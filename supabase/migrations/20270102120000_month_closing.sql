-- The closing of a month, the transfers that settle it and the trips validated too
-- late for it.
--
-- Rules enforced here, in the database, whatever the client:
-- - a month closes on the 1st of the next one at 09:00, at the group's time. The job
--   runs every day: a closing that was missed is made on the next run;
-- - each month closes on its own: an unpaid transfer stays due in its month, and the
--   payments of a past month never count in the balances of the current one;
-- - the biggest debtor pays the biggest creditor, again and again: a month always
--   takes fewer transfers than people;
-- - the amounts of a transfer never change. The debtor declares having paid, and may
--   take it back until the creditor confirms; the creditor confirms, declared or not,
--   or says they received nothing. A confirmation is final and books the payment;
-- - nobody is left to confirm a transfer to a deleted account: the declaration of the
--   debtor settles it;
-- - a trip forgotten when its month closed is validated, once, or cancelled within 31
--   days: it counts in the current month. A trip already validated is not corrected
--   after the closing.

create extension if not exists pg_cron;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

-- What a member owes another for a closed month. To pay without any date, paid
-- according to the debtor once declared, settled once confirmed.
create table TRANSFER (
  TRF_ID uuid primary key default gen_random_uuid(),
  TRF_GROUP_ID uuid not null,
  TRF_MONTH date not null,
  TRF_DEBTOR_ID uuid not null,
  TRF_CREDITOR_ID uuid not null,
  TRF_AMOUNT_CENTS integer not null check (TRF_AMOUNT_CENTS > 0),
  TRF_DECLARED_AT timestamptz,
  TRF_CONFIRMED_AT timestamptz,
  check (TRF_DEBTOR_ID <> TRF_CREDITOR_ID),
  unique (TRF_GROUP_ID, TRF_MONTH, TRF_DEBTOR_ID, TRF_CREDITOR_ID),
  foreign key (TRF_GROUP_ID, TRF_MONTH)
    references MONTH_CLOSING (MCL_GROUP_ID, MCL_MONTH) on delete restrict,
  foreign key (TRF_DEBTOR_ID, TRF_GROUP_ID) references MEMBER (MBR_ID, MBR_GROUP_ID),
  foreign key (TRF_CREDITOR_ID, TRF_GROUP_ID) references MEMBER (MBR_ID, MBR_GROUP_ID)
);

create index TRANSFER_DEBTOR_INDEX on TRANSFER (TRF_DEBTOR_ID);
create index TRANSFER_CREDITOR_INDEX on TRANSFER (TRF_CREDITOR_ID);

comment on column TRANSFER.TRF_CONFIRMED_AT is
  'Final. May come without a declaration: cash handed over in person.';

create function private.check_transfer_change() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.trf_confirmed_at is not null
    or (new.trf_id, new.trf_group_id, new.trf_month, new.trf_debtor_id, new.trf_creditor_id,
        new.trf_amount_cents)
      is distinct from
      (old.trf_id, old.trf_group_id, old.trf_month, old.trf_debtor_id, old.trf_creditor_id,
        old.trf_amount_cents) then
    raise exception 'TRANSFER_FROZEN'
      using detail = 'only the payment of an unconfirmed transfer changes';
  end if;

  return new;
end;
$$;

create trigger TRANSFER_CHECK_CHANGE
  before update on TRANSFER
  for each row execute function private.check_transfer_change();
create trigger TRANSFER_NO_DELETE
  before delete on TRANSFER
  for each row execute function private.reject_change();
create trigger TRANSFER_NO_TRUNCATE
  before truncate on TRANSFER
  for each statement execute function private.reject_change();

-- ---------------------------------------------------------------------------
-- What the trips of a month come to
-- ---------------------------------------------------------------------------

-- MEMBER_MONTH_BALANCE without the payments: they are booked in the month they are
-- confirmed, and settle a month already closed. No payment is ever reversed, since a
-- confirmation is final: leaving their kind out is enough. security_invoker: the view
-- applies the row level security of the ledger to the reader.
create view MEMBER_MONTH_SHARE with (security_invoker = true) as
select
  m.lge_group_id as MMS_GROUP_ID,
  m.member_id as MMS_MEMBER_ID,
  m.lge_month as MMS_MONTH,
  sum(m.delta_cents)::integer as MMS_NET_CENTS
from (
  select e.lge_group_id, e.lge_month, e.lge_creditor_id as member_id, e.lge_amount_cents as delta_cents
  from LEDGER_ENTRY e
  where e.lge_kind <> 'PAYMENT'
  union all
  select e.lge_group_id, e.lge_month, e.lge_debtor_id, -e.lge_amount_cents
  from LEDGER_ENTRY e
  where e.lge_kind <> 'PAYMENT'
) m
group by m.lge_group_id, m.member_id, m.lge_month;

-- ---------------------------------------------------------------------------
-- Closing the months
-- ---------------------------------------------------------------------------

-- The months of a group still open at a given time, the current one included, from
-- the month the group was created in.
create function private.list_open_months(p_group_id uuid, p_now timestamptz)
returns table (month date)
language sql
stable
set search_path = ''
as $$
  select opened.month::date
    from public.carpool_group g
    cross join lateral generate_series(
      date_trunc('month', g.cpg_created_at at time zone g.cpg_time_zone),
      date_trunc('month', p_now at time zone g.cpg_time_zone),
      interval '1 month'
    ) as opened (month)
    where g.cpg_id = p_group_id
      and not exists (
        select 1 from public.month_closing c
        where c.mcl_group_id = p_group_id and c.mcl_month = opened.month::date
      )
    order by opened.month;
$$;

-- The transfers that bring every balance to zero, the balances given in the order of
-- their members. Pure: it reads no table. Each transfer settles at least one person,
-- and the last one settles two: there are fewer transfers than people. The ids break
-- the ties, so that the same balances always give the same transfers.
create function private.settle_balances(p_member_ids uuid[], p_net_cents integer[])
returns table (debtor_id uuid, creditor_id uuid, amount_cents integer)
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_net_cents integer[] := p_net_cents;
  v_debtor integer;
  v_creditor integer;
begin
  loop
    select i into v_debtor
      from generate_subscripts(v_net_cents, 1) as i
      order by v_net_cents[i], p_member_ids[i]
      limit 1;
    select i into v_creditor
      from generate_subscripts(v_net_cents, 1) as i
      order by v_net_cents[i] desc, p_member_ids[i]
      limit 1;

    exit when coalesce(v_net_cents[v_debtor], 0) >= 0
      or coalesce(v_net_cents[v_creditor], 0) <= 0;

    debtor_id := p_member_ids[v_debtor];
    creditor_id := p_member_ids[v_creditor];
    amount_cents := least(-v_net_cents[v_debtor], v_net_cents[v_creditor]);
    return next;

    v_net_cents[v_debtor] := v_net_cents[v_debtor] + amount_cents;
    v_net_cents[v_creditor] := v_net_cents[v_creditor] - amount_cents;
  end loop;
end;
$$;

-- Closes a month and writes its transfers. Closing it again changes nothing. The
-- month is held before any balance is read: a validation under way has committed by
-- then, and the next ones wait, then find the month closed.
create function private.close_month(p_group_id uuid, p_month date) returns void
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_member_ids uuid[];
  v_net_cents integer[];
begin
  perform private.lock_month(p_group_id, p_month, true);

  if exists (
    select 1 from public.month_closing c
    where c.mcl_group_id = p_group_id and c.mcl_month = p_month
  ) then
    return;
  end if;

  insert into public.month_closing (mcl_group_id, mcl_month) values (p_group_id, p_month);

  -- One balance per person: someone who left and came back during the month is two
  -- members, and owes, or is owed, only once.
  select array_agg(person.member_id), array_agg(person.net_cents)
    into v_member_ids, v_net_cents
    from (
      select
        (array_agg(m.mbr_id order by m.mbr_joined_at desc, m.mbr_id))[1] as member_id,
        sum(s.mms_net_cents)::integer as net_cents
      from public.member_month_share s
      join public.member m on m.mbr_id = s.mms_member_id
      where s.mms_group_id = p_group_id and s.mms_month = p_month
      group by coalesce(m.mbr_user_id, m.mbr_id)
    ) person
    where person.net_cents <> 0;

  insert into public.transfer (
    trf_group_id, trf_month, trf_debtor_id, trf_creditor_id, trf_amount_cents
  )
    select p_group_id, p_month, s.debtor_id, s.creditor_id, s.amount_cents
      from private.settle_balances(v_member_ids, v_net_cents) s;
end;
$$;

-- Closes every month whose time has come: the 1st of the next month at 09:00, at the
-- group's time. The drivers of the last day have until then to validate their trip.
create function private.close_due_months(p_now timestamptz) returns void
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_due record;
begin
  for v_due in
    select g.cpg_id as group_id, o.month
      from public.carpool_group g
      cross join lateral private.list_open_months(g.cpg_id, p_now) o
      where o.month + interval '1 month' + interval '9 hours' <= p_now at time zone g.cpg_time_zone
      order by g.cpg_id, o.month
  loop
    perform private.close_month(v_due.group_id, v_due.month);
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- Settling the transfers
-- ---------------------------------------------------------------------------

-- The transfer the caller owes, or is owed, locked until the end of the transaction.
-- Its people are compared by user: one who left the group and came back is a new
-- member, and still settles what they owed.
create function private.lock_transfer(p_transfer_id uuid, p_is_debtor boolean)
returns public.transfer
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_transfer public.transfer;
begin
  if v_user_id is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;

  select t.* into v_transfer
    from public.transfer t
    where t.trf_id = p_transfer_id
      and exists (
        select 1 from public.member m
        where m.mbr_user_id = v_user_id
          and (
            (p_is_debtor and m.mbr_id = t.trf_debtor_id)
            or (not p_is_debtor and m.mbr_id = t.trf_creditor_id)
          )
      )
    for update;

  if not found then
    raise exception 'TRANSFER_NOT_FOUND'
      using detail = 'the caller has no such transfer on this side';
  end if;

  return v_transfer;
end;
$$;

-- Confirms a transfer and books its payment, in the current month: the one of the
-- transfer is closed. Without an author, the server settles it on its own.
create function private.settle_transfer(p_transfer public.transfer, p_author_id uuid)
returns void
language plpgsql
volatile
set search_path = ''
as $$
begin
  update public.transfer t
    set trf_confirmed_at = now()
    where t.trf_id = p_transfer.trf_id;

  insert into public.ledger_entry (
    lge_group_id, lge_debtor_id, lge_creditor_id, lge_amount_cents, lge_kind,
    lge_origin_id, lge_author_id, lge_month
  )
    select g.cpg_id, p_transfer.trf_creditor_id, p_transfer.trf_debtor_id,
        p_transfer.trf_amount_cents, 'PAYMENT', p_transfer.trf_id, p_author_id,
        date_trunc('month', now() at time zone g.cpg_time_zone)::date
      from public.carpool_group g
      where g.cpg_id = p_transfer.trf_group_id;
end;
$$;

-- Settles what nobody is left to confirm: the creditor deleted their account after
-- the declaration of the debtor, or both accounts are gone.
create function private.settle_orphan_transfers() returns void
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_transfer public.transfer;
begin
  for v_transfer in
    select t.*
      from public.transfer t
      join public.member c on c.mbr_id = t.trf_creditor_id
      join public.member d on d.mbr_id = t.trf_debtor_id
      where t.trf_confirmed_at is null
        and c.mbr_user_id is null
        and (t.trf_declared_at is not null or d.mbr_user_id is null)
      order by t.trf_id
      for update of t
  loop
    perform private.settle_transfer(v_transfer, null);
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- Trips forgotten when their month closed
-- ---------------------------------------------------------------------------

-- Whether a trip is recent enough to be validated once its month is closed.
create function private.is_late_validation_open(p_trip_date date, p_time_zone text)
returns boolean
language sql
stable
set search_path = ''
as $$
  select (now() at time zone p_time_zone)::date - p_trip_date <= 31;
$$;

-- Holds the month of a trip until the end of the transaction, and tells whether the
-- trip comes late: its month is closed, but it was forgotten and is still recent. Any
-- other trip of a closed month is refused.
create function private.check_trip_month(p_trip public.trip) returns boolean
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_month date := private.month_of(p_trip);
  v_time_zone text;
begin
  perform private.lock_month(p_trip.trp_group_id, v_month, false);

  if not exists (
    select 1 from public.month_closing c
    where c.mcl_group_id = p_trip.trp_group_id and c.mcl_month = v_month
  ) then
    return false;
  end if;

  select g.cpg_time_zone into v_time_zone
    from public.carpool_group g
    where g.cpg_id = p_trip.trp_group_id;

  if p_trip.trp_validated_at is not null
    or not private.is_late_validation_open(p_trip.trp_date, v_time_zone) then
    raise exception 'MONTH_CLOSED'
      using detail = format('month %s is closed for group %s', v_month, p_trip.trp_group_id);
  end if;

  return true;
end;
$$;

-- Books the shares of a trip whose month is closed, in the current month: one
-- adjustment per passenger who rode. It runs once per trip, so nothing is reversed.
create function private.book_late_trip_shares(p_trip public.trip) returns void
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_share_cents integer;
begin
  select private.passenger_share_cents(p_trip.trp_price_cents, count(*)::integer)
    into v_share_cents
    from public.trip_member tm
    where tm.tmb_trip_id = p_trip.trp_id and not tm.tmb_is_absent;

  insert into public.ledger_entry (
    lge_group_id, lge_debtor_id, lge_creditor_id, lge_amount_cents, lge_kind,
    lge_origin_id, lge_author_id, lge_month, lge_concerned_month, lge_reason
  )
    select g.cpg_id, tm.tmb_member_id, p_trip.trp_driver_id, v_share_cents, 'ADJUSTMENT',
        p_trip.trp_id, p_trip.trp_driver_id,
        date_trunc('month', now() at time zone g.cpg_time_zone)::date,
        private.month_of(p_trip), 'LATE_VALIDATION'
      from public.trip_member tm
      join public.carpool_group g on g.cpg_id = p_trip.trp_group_id
      where tm.tmb_trip_id = p_trip.trp_id and not tm.tmb_is_absent;
end;
$$;

revoke all on function
  private.check_transfer_change(),
  private.list_open_months(uuid, timestamptz),
  private.settle_balances(uuid[], integer[]),
  private.close_month(uuid, date),
  private.close_due_months(timestamptz),
  private.lock_transfer(uuid, boolean),
  private.settle_transfer(public.transfer, uuid),
  private.settle_orphan_transfers(),
  private.is_late_validation_open(date, text),
  private.check_trip_month(public.trip),
  private.book_late_trip_shares(public.trip)
  from public, anon, authenticated;

-- list_my_open_months runs as the caller and shares these two rules with the closing
-- and with the validation. They read nothing the caller cannot read.
grant execute on function
  private.list_open_months(uuid, timestamptz),
  private.is_late_validation_open(date, text)
  to authenticated;

-- Same function as in 20261230120000_validate_trip.sql, which explains its
-- parameters, but for the month of the trip: closed, it still takes a forgotten trip,
-- counted in the current month. Same signature: the grants stay.
create or replace function public.validate_trip(
  p_trip_id uuid,
  p_price_cents integer,
  p_validated_at timestamptz,
  p_rider_ids uuid[],
  p_absentee_ids uuid[],
  p_added_ids uuid[]
) returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_trip public.trip;
  v_is_late boolean;
  v_rider_ids uuid[] := array(select distinct unnest(p_rider_ids));
  v_absentee_ids uuid[] := array(select distinct unnest(p_absentee_ids));
  v_added_ids uuid[] := array(select distinct unnest(p_added_ids));
  v_listed_count integer;
  v_known_count integer;
  v_boarding_user_id uuid;
begin
  if v_user_id is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;

  v_trip := private.lock_own_trip(v_user_id, p_trip_id);

  if not private.has_left(v_trip) then
    raise exception 'TRIP_NOT_LEFT'
      using detail = 'a trip is validated from its departure time on';
  end if;

  v_is_late := private.check_trip_month(v_trip);

  if p_validated_at is distinct from v_trip.trp_validated_at then
    raise exception 'VALIDATION_CHANGED'
      using detail = 'the trip was validated since the driver read it';
  end if;

  -- Everyone the trip carries is on one of the two lists, once, and nobody else
  -- is. A null in a list is counted and matches nobody: it is refused here.
  select count(*),
      count(*) filter (where tm.tmb_member_id = any (v_rider_ids || v_absentee_ids))
    into v_listed_count, v_known_count
    from public.trip_member tm
    where tm.tmb_trip_id = p_trip_id;

  if v_known_count <> v_listed_count
    or cardinality(v_rider_ids) + cardinality(v_absentee_ids) <> v_listed_count
    or exists (
      select 1 from public.trip_member tm
      where tm.tmb_trip_id = p_trip_id and tm.tmb_member_id = any (v_added_ids)
    ) then
    raise exception 'PASSENGERS_CHANGED'
      using detail = 'the passengers are not the ones the driver read';
  end if;

  if p_price_cents is distinct from v_trip.trp_price_cents then
    raise exception 'PRICE_CHANGED'
      using detail = 'a driver validates the price they saw';
  end if;

  if cardinality(v_rider_ids) + cardinality(v_added_ids) > 8 then
    raise exception 'TOO_MANY_PARTICIPANTS'
      using detail = 'a trip carries 9 people at most, driver included';
  end if;

  if (
    select count(*) from private.list_addable_members(p_trip_id) a
    where a.member_id = any (v_added_ids)
  ) <> cardinality(v_added_ids) then
    raise exception 'PASSENGER_NOT_ADDABLE'
      using detail = 'only a member of the group since the day of the trip is added';
  end if;

  -- Only those who become aboard may already be in another car: the others hold
  -- their day since they got in. Someone who deleted their account has no other car.
  for v_boarding_user_id in
    select distinct m.mbr_user_id
      from public.member m
      where m.mbr_user_id is not null
        and (
          m.mbr_id = any (v_added_ids)
          or exists (
            select 1 from public.trip_member tm
            where tm.tmb_trip_id = p_trip_id
              and tm.tmb_member_id = m.mbr_id
              and tm.tmb_is_absent
              and tm.tmb_member_id = any (v_rider_ids)
          )
        )
      order by m.mbr_user_id
  loop
    perform private.lock_user_day(v_boarding_user_id, v_trip.trp_date);

    -- Neither the person nor the other car is named: it may be in a group the
    -- caller does not belong to. list_trip_candidates says who is not available.
    if private.is_in_another_car(v_boarding_user_id, v_trip.trp_date, p_trip_id) then
      raise exception 'PASSENGER_BUSY'
        using detail = 'a member rides in one car a day at most';
    end if;
  end loop;

  delete from public.trip_member tm
    where tm.tmb_trip_id = p_trip_id
      and tm.tmb_is_added
      and tm.tmb_member_id = any (v_absentee_ids);

  update public.trip_member tm
    set tmb_is_absent = not tm.tmb_is_absent
    where tm.tmb_trip_id = p_trip_id
      and tm.tmb_is_absent <> (tm.tmb_member_id = any (v_absentee_ids));

  insert into public.trip_member (tmb_trip_id, tmb_group_id, tmb_member_id, tmb_is_added)
    select p_trip_id, v_trip.trp_group_id, added.member_id, true
      from unnest(v_added_ids) as added (member_id);

  if v_is_late then
    perform private.book_late_trip_shares(v_trip);
  else
    perform private.book_trip_shares(v_trip);
  end if;

  -- The clock rather than now(), which stands still for a whole transaction: two
  -- validations never bear the same time.
  update public.trip t
    set trp_validated_at = clock_timestamp()
    where t.trp_id = p_trip_id;
end;
$$;

-- Same function as in 20261230120000_validate_trip.sql, but for the month of the trip:
-- a forgotten trip that did not take place is cancelled as late as it is validated.
-- It has no entry in the ledger: the closed month does not change.
create or replace function public.cancel_trip(p_trip_id uuid, p_passenger_ids uuid[]) returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_trip public.trip;
begin
  if v_user_id is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;

  -- The lock holds the joins back: nobody gets in between the check and the
  -- cancellation.
  v_trip := private.lock_own_trip(v_user_id, p_trip_id);

  if v_trip.trp_validated_at is not null then
    raise exception 'TRIP_VALIDATED'
      using detail = 'a validated trip is corrected, not cancelled';
  end if;

  perform private.check_trip_month(v_trip);

  -- array_position finds nobody in a null list, nor in a list holding a null:
  -- a comparison would let both through.
  if exists (
    select 1 from public.trip_member tm
    where tm.tmb_trip_id = p_trip_id
      and array_position(p_passenger_ids, tm.tmb_member_id) is null
  ) then
    raise exception 'PASSENGER_JOINED'
      using detail = 'a passenger got in since the driver read who is aboard';
  end if;

  update public.trip t
    set trp_cancelled_at = now()
    where t.trp_id = p_trip_id;
end;
$$;

-- Same function as in 20261230120000_validate_trip.sql, which describes what comes
-- back, but for the booked shares: those of a trip validated late are adjustments.
create or replace function public.list_my_trips(p_from date, p_to date)
returns table (
  trip_id uuid,
  group_id uuid,
  group_name text,
  trip_date date,
  departure_time text,
  return_time text,
  price_cents integer,
  seats integer,
  driver_member_id uuid,
  driver_first_name text,
  is_driver_me boolean,
  passengers jsonb,
  is_cancelled boolean,
  absentees jsonb,
  departs_at timestamptz,
  validated_at timestamptz,
  passenger_share_cents integer,
  driver_share_cents integer
)
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;

  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 30 then
    raise exception 'INVALID_PERIOD'
      using detail = 'a period runs forward over 31 days at most';
  end if;

  return query
    select
      t.trp_id,
      g.cpg_id,
      g.cpg_name,
      t.trp_date,
      to_char(t.trp_departure_time, 'HH24:MI'),
      to_char(t.trp_return_time, 'HH24:MI'),
      t.trp_price_cents,
      t.trp_seats,
      d.mbr_id,
      dp.prf_first_name,
      coalesce(d.mbr_user_id = v_user_id, false),
      carried.passengers,
      t.trp_cancelled_at is not null,
      carried.absentees,
      (t.trp_date + t.trp_departure_time) at time zone g.cpg_time_zone,
      t.trp_validated_at,
      booked.share_cents,
      case
        when t.trp_validated_at is not null
          then t.trp_price_cents - coalesce(booked.total_cents, 0)
      end
    from public.trip t
    join public.carpool_group g on g.cpg_id = t.trp_group_id
    join public.member d on d.mbr_id = t.trp_driver_id
    left join public.profile dp on dp.prf_user_id = d.mbr_user_id
    cross join lateral (
      select
        coalesce(
          jsonb_agg(person.description order by person.joined_at, person.member_id)
            filter (where not person.is_absent),
          '[]'::jsonb
        ) as passengers,
        coalesce(
          jsonb_agg(person.description order by person.joined_at, person.member_id)
            filter (where person.is_absent),
          '[]'::jsonb
        ) as absentees
      from (
        select
          tm.tmb_member_id as member_id,
          tm.tmb_joined_at as joined_at,
          tm.tmb_is_absent as is_absent,
          jsonb_build_object(
            'member_id', tm.tmb_member_id,
            'first_name', pp.prf_first_name,
            'is_me', coalesce(pm.mbr_user_id = v_user_id, false)
          ) as description
        from public.trip_member tm
        join public.member pm on pm.mbr_id = tm.tmb_member_id
        left join public.profile pp on pp.prf_user_id = pm.mbr_user_id
        where tm.tmb_trip_id = t.trp_id
      ) person
    ) carried
    -- The passengers of a trip all pay the same: any of their shares is the share.
    cross join lateral (
      select max(e.lge_amount_cents) as share_cents, sum(e.lge_amount_cents)::integer as total_cents
        from public.ledger_entry e
        where e.lge_origin_id = t.trp_id
          and e.lge_kind in ('TRIP_SHARE', 'ADJUSTMENT')
          and not exists (
            select 1 from public.ledger_entry r where r.lge_reversed_id = e.lge_id
          )
    ) booked
    where t.trp_date between p_from and p_to
      and (
        t.trp_cancelled_at is null
        or exists (
          select 1
            from public.trip_member tm
            join public.member pm on pm.mbr_id = tm.tmb_member_id
            where tm.tmb_trip_id = t.trp_id
              and pm.mbr_user_id = v_user_id
        )
      )
    order by t.trp_date, g.cpg_name, g.cpg_id, t.trp_departure_time, t.trp_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Functions called by the app: writing
-- ---------------------------------------------------------------------------

-- The app moves no money: these functions only record what people say. Each one says
-- again without error what is already true, so that a call sent twice is harmless.

-- The debtor says they paid.
create function public.declare_payment(p_transfer_id uuid) returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_transfer public.transfer := private.lock_transfer(p_transfer_id, true);
begin
  if v_transfer.trf_confirmed_at is not null then
    return;
  end if;

  if v_transfer.trf_declared_at is null then
    update public.transfer t
      set trf_declared_at = now()
      where t.trf_id = p_transfer_id;
  end if;

  if exists (
    select 1 from public.member m
    where m.mbr_id = v_transfer.trf_creditor_id and m.mbr_user_id is null
  ) then
    perform private.settle_transfer(v_transfer, v_transfer.trf_debtor_id);
  end if;
end;
$$;

-- The debtor takes their declaration back, as long as it is not confirmed.
create function public.cancel_payment(p_transfer_id uuid) returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_transfer public.transfer := private.lock_transfer(p_transfer_id, true);
begin
  if v_transfer.trf_confirmed_at is not null then
    raise exception 'TRANSFER_CONFIRMED'
      using detail = 'a confirmed payment is final';
  end if;

  update public.transfer t
    set trf_declared_at = null
    where t.trf_id = p_transfer_id;
end;
$$;

-- The creditor says they received the money, whether the debtor declared it or not.
create function public.confirm_payment(p_transfer_id uuid) returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_transfer public.transfer := private.lock_transfer(p_transfer_id, false);
begin
  if v_transfer.trf_confirmed_at is not null then
    return;
  end if;

  perform private.settle_transfer(v_transfer, v_transfer.trf_creditor_id);
end;
$$;

-- The creditor says they received nothing: the transfer is to pay again.
create function public.refuse_payment(p_transfer_id uuid) returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_transfer public.transfer := private.lock_transfer(p_transfer_id, false);
begin
  if v_transfer.trf_confirmed_at is not null then
    raise exception 'TRANSFER_CONFIRMED'
      using detail = 'a confirmed payment is final';
  end if;

  update public.transfer t
    set trf_declared_at = null
    where t.trf_id = p_transfer_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Functions called by the app: reading
-- ---------------------------------------------------------------------------

-- Where the caller stands in the open months of each of their groups: the current
-- one and, on the 1st until the closing, the one before. net_cents is negative when
-- they would owe money. trip_count counts their validated trips, and
-- to_validate_count those that left with someone aboard and may still move the
-- amount, the forgotten ones included. It runs as the caller (security invoker), like
-- the next one: the row level security policies decide what comes back.
create function public.list_my_open_months()
returns table (
  group_id uuid,
  group_name text,
  month date,
  is_current boolean,
  net_cents integer,
  trip_count integer,
  to_validate_count integer
)
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;

  return query
    select
      g.cpg_id,
      g.cpg_name,
      opened.month,
      opened.is_current,
      coalesce(mine.net_cents, 0)::integer,
      booked.trip_count,
      forgotten.trip_count
    from public.member me
    join public.carpool_group g on g.cpg_id = me.mbr_group_id
    cross join lateral (
      select
        o.month,
        o.month = date_trunc('month', now() at time zone g.cpg_time_zone)::date as is_current
      from private.list_open_months(g.cpg_id, now()) o
    ) opened
    -- The caller may be several members of the group: one per stay.
    cross join lateral (
      select array_agg(m.mbr_id) as ids
        from public.member m
        where m.mbr_group_id = g.cpg_id and m.mbr_user_id = v_user_id
    ) stays
    cross join lateral (
      select sum(s.mms_net_cents) as net_cents
        from public.member_month_share s
        where s.mms_group_id = g.cpg_id
          and s.mms_month = opened.month
          and s.mms_member_id = any (stays.ids)
    ) mine
    cross join lateral (
      select count(distinct e.lge_origin_id)::integer as trip_count
        from public.ledger_entry e
        where e.lge_group_id = g.cpg_id
          and e.lge_month = opened.month
          and e.lge_kind in ('TRIP_SHARE', 'ADJUSTMENT')
          and (e.lge_debtor_id = any (stays.ids) or e.lge_creditor_id = any (stays.ids))
          and not exists (
            select 1 from public.ledger_entry r where r.lge_reversed_id = e.lge_id
          )
    ) booked
    cross join lateral (
      select count(*)::integer as trip_count
        from public.trip t
        where t.trp_group_id = g.cpg_id
          and t.trp_cancelled_at is null
          and t.trp_validated_at is null
          and t.trp_date + t.trp_departure_time <= now() at time zone g.cpg_time_zone
          and exists (
            select 1 from public.trip_member tm
            where tm.tmb_trip_id = t.trp_id
              and (t.trp_driver_id = any (stays.ids) or tm.tmb_member_id = any (stays.ids))
          )
          and (
            date_trunc('month', t.trp_date::timestamp)::date = opened.month
            or (
              opened.is_current
              and private.is_late_validation_open(t.trp_date, g.cpg_time_zone)
              and exists (
                select 1 from public.month_closing c
                where c.mcl_group_id = g.cpg_id
                  and c.mcl_month = date_trunc('month', t.trp_date::timestamp)::date
              )
            )
          )
    ) forgotten
    where me.mbr_user_id = v_user_id and me.mbr_left_at is null
    order by g.cpg_name, g.cpg_id, opened.month desc;
end;
$$;

-- The closed months of the groups of the caller that still hold a transfer to settle,
-- and the last closed one of each group in any case. The whole group reads all of its
-- transfers. A first name is null once its member deleted their account.
create function public.list_my_closed_months()
returns table (
  group_id uuid,
  group_name text,
  month date,
  transfers jsonb
)
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;

  return query
    select g.cpg_id, g.cpg_name, c.mcl_month, listed.transfers
    from public.member me
    join public.carpool_group g on g.cpg_id = me.mbr_group_id
    join public.month_closing c on c.mcl_group_id = g.cpg_id
    cross join lateral (
      select
        coalesce(bool_or(t.trf_confirmed_at is null), false) as is_unsettled,
        coalesce(
          jsonb_agg(
            jsonb_build_object(
              'transfer_id', t.trf_id,
              'debtor', jsonb_build_object(
                'member_id', d.mbr_id,
                'first_name', dp.prf_first_name,
                'is_me', coalesce(d.mbr_user_id = v_user_id, false)
              ),
              'creditor', jsonb_build_object(
                'member_id', r.mbr_id,
                'first_name', rp.prf_first_name,
                'is_me', coalesce(r.mbr_user_id = v_user_id, false)
              ),
              'amount_cents', t.trf_amount_cents,
              'status', case
                when t.trf_confirmed_at is not null then 'CONFIRMED'
                when t.trf_declared_at is not null then 'DECLARED'
                else 'TO_PAY'
              end
            )
            order by t.trf_amount_cents desc, t.trf_id
          ),
          '[]'::jsonb
        ) as transfers
      from public.transfer t
      join public.member d on d.mbr_id = t.trf_debtor_id
      join public.member r on r.mbr_id = t.trf_creditor_id
      left join public.profile dp on dp.prf_user_id = d.mbr_user_id
      left join public.profile rp on rp.prf_user_id = r.mbr_user_id
      where t.trf_group_id = g.cpg_id and t.trf_month = c.mcl_month
    ) listed
    where me.mbr_user_id = v_user_id
      and me.mbr_left_at is null
      and (
        listed.is_unsettled
        or c.mcl_month = (
          select max(l.mcl_month) from public.month_closing l where l.mcl_group_id = g.cpg_id
        )
      )
    order by g.cpg_name, g.cpg_id, c.mcl_month desc;
end;
$$;

-- Supabase grants execute on new public functions to anon: only signed-in users call them.
revoke all on function
  public.declare_payment(uuid),
  public.cancel_payment(uuid),
  public.confirm_payment(uuid),
  public.refuse_payment(uuid),
  public.list_my_open_months(),
  public.list_my_closed_months()
  from public, anon;
grant execute on function
  public.declare_payment(uuid),
  public.cancel_payment(uuid),
  public.confirm_payment(uuid),
  public.refuse_payment(uuid),
  public.list_my_open_months(),
  public.list_my_closed_months()
  to authenticated;

-- ---------------------------------------------------------------------------
-- Row level security and privileges
-- ---------------------------------------------------------------------------

alter table TRANSFER enable row level security;

create policy TRANSFER_SELECT_MEMBER on TRANSFER
  for select to authenticated
  using (private.is_active_member(trf_group_id));

revoke all on TRANSFER, MEMBER_MONTH_SHARE from anon, authenticated;
grant select on TRANSFER, MEMBER_MONTH_SHARE to authenticated;
revoke delete, truncate on TRANSFER from service_role;

-- ---------------------------------------------------------------------------
-- Every day
-- ---------------------------------------------------------------------------

-- pg_cron counts in UTC: 07:00 and 08:00 are 09:00 in Paris, in summer and in winter.
-- The first run of a winter 1st comes an hour early and closes nothing.
select cron.schedule(
  'close-due-months', '0 7,8 * * *', $$ select private.close_due_months(now()) $$
);
select cron.schedule(
  'settle-orphan-transfers', '30 8 * * *', $$ select private.settle_orphan_transfers() $$
);
