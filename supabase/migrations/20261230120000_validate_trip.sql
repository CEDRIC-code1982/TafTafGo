-- Validating a trip: its driver says who really rode, which books the shares.
--
-- Rules enforced here, in the database, whatever the client:
-- - only the driver validates their trip, from its departure time on, until its
--   month is closed;
-- - a registered passenger marked absent pays nothing; a colleague who rode
--   without being registered is added by the driver, if they were already in the
--   group on the day of the trip;
-- - a member rides in one car a day: the other driver marks them absent before
--   this one counts them aboard;
-- - each passenger owes the driver the price divided by everyone aboard, driver
--   included, rounded up to the cent; the driver bears the difference;
-- - a validation is corrected the same way, as often as needed: an entry that no
--   longer holds is reversed, the new ones are added, nothing is erased;
-- - from the departure time on, nobody takes or gives up a seat: the driver alone
--   says who rode. They may also cancel a trip that did not take place, as long
--   as they have not validated it.
--
-- Locks, always taken in this order: the trip, the month of its group, then the
-- day of each person, sorted by user. Whatever closes a month takes the month
-- alone (private.lock_month, exclusive), before it reads any balance.

-- ---------------------------------------------------------------------------
-- What a validation keeps
-- ---------------------------------------------------------------------------

alter table TRIP
  add column TRP_VALIDATED_AT timestamptz,
  add constraint TRIP_VALIDATED_OR_CANCELLED
    check (TRP_VALIDATED_AT is null or TRP_CANCELLED_AT is null);

comment on column TRIP.TRP_VALIDATED_AT is
  'When the driver last said who rode, null while they have not. Changes with every correction.';

alter table TRIP_MEMBER
  add column TMB_IS_ABSENT boolean not null default false,
  add column TMB_IS_ADDED boolean not null default false,
  add constraint TRIP_MEMBER_ABSENT_OR_ADDED check (not (TMB_IS_ABSENT and TMB_IS_ADDED));

comment on column TRIP_MEMBER.TMB_IS_ABSENT is
  'Registered, but did not ride: pays nothing, and may ride in another car that day.';
comment on column TRIP_MEMBER.TMB_IS_ADDED is
  'Not registered: added by the driver when they validated. Removed, not marked absent, when a correction takes them out.';

-- Serves the shares of a trip, read each time the trip is listed or corrected.
create index LEDGER_ENTRY_ORIGIN_INDEX on LEDGER_ENTRY (LGE_ORIGIN_ID);

-- ---------------------------------------------------------------------------
-- Months being closed
-- ---------------------------------------------------------------------------

-- Holds a month of a group until the end of the transaction: shared by those who
-- write in it, exclusive for the one who closes it. The seed differs from the one
-- of private.lock_user_day: a group and a user never share a key.
create function private.lock_month(p_group_id uuid, p_month date, p_is_exclusive boolean)
returns void
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_key bigint := pg_catalog.hashtextextended(p_group_id::text || '/' || p_month::text, 1);
begin
  if p_is_exclusive then
    perform pg_catalog.pg_advisory_xact_lock(v_key);
  else
    perform pg_catalog.pg_advisory_xact_lock_shared(v_key);
  end if;
end;
$$;

-- Refuses a closed month, and keeps an open one open until the end of the
-- transaction. The closing is looked for once the lock is held: a closing in
-- progress has committed by then.
create function private.check_month_open(p_group_id uuid, p_month date) returns void
language plpgsql
volatile
set search_path = ''
as $$
begin
  perform private.lock_month(p_group_id, p_month, false);

  if exists (
    select 1 from public.month_closing c
    where c.mcl_group_id = p_group_id and c.mcl_month = p_month
  ) then
    raise exception 'MONTH_CLOSED'
      using detail = format('month %s is closed for group %s', p_month, p_group_id);
  end if;
end;
$$;

-- Same checks as before, the first one now holding the month: an entry cannot
-- slip into a month whose closing has already read the balances.
create or replace function private.check_ledger_entry() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reversed public.ledger_entry%rowtype;
  v_current_month date;
begin
  perform private.check_month_open(new.lge_group_id, new.lge_month);

  if new.lge_kind = 'REVERSAL' then
    select * into v_reversed from public.ledger_entry e where e.lge_id = new.lge_reversed_id;

    if v_reversed.lge_kind = 'REVERSAL'
      or v_reversed.lge_debtor_id <> new.lge_creditor_id
      or v_reversed.lge_creditor_id <> new.lge_debtor_id
      or v_reversed.lge_amount_cents <> new.lge_amount_cents
      or v_reversed.lge_month <> new.lge_month then
      raise exception 'INVALID_REVERSAL'
        using detail = 'a reversal swaps debtor and creditor of a non-reversal entry, same amount, same month';
    end if;
  end if;

  if new.lge_kind = 'ADJUSTMENT' then
    select date_trunc('month', now() at time zone g.cpg_time_zone)::date
      into v_current_month
      from public.carpool_group g
      where g.cpg_id = new.lge_group_id;

    if new.lge_month <> v_current_month or not exists (
      select 1 from public.month_closing c
      where c.mcl_group_id = new.lge_group_id and c.mcl_month = new.lge_concerned_month
    ) then
      raise exception 'INVALID_ADJUSTMENT'
        using detail = 'an adjustment is booked in the current month and corrects a closed month';
    end if;
  end if;

  return new;
end;
$$;

create function private.lock_closing_month() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.lock_month(new.mcl_group_id, new.mcl_month, true);

  return new;
end;
$$;

create trigger MONTH_CLOSING_LOCK
  before insert on MONTH_CLOSING
  for each row execute function private.lock_closing_month();

-- ---------------------------------------------------------------------------
-- Checks shared by the functions below
-- ---------------------------------------------------------------------------

-- Whether the user rides a trip that day as a passenger, in any of their groups.
-- A passenger marked absent did not ride it.
create or replace function private.is_riding_on(p_user_id uuid, p_date date) returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (
    select 1
      from public.trip_member tm
      join public.member m on m.mbr_id = tm.tmb_member_id
      join public.trip t on t.trp_id = tm.tmb_trip_id
      where m.mbr_user_id = p_user_id
        and t.trp_date = p_date
        and t.trp_cancelled_at is null
        and not tm.tmb_is_absent
  );
$$;

-- Whether another trip than this one already counts the user that day, as its
-- driver or as a passenger who rode, in any of their groups.
create function private.is_in_another_car(p_user_id uuid, p_date date, p_trip_id uuid)
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (
    select 1
      from public.trip t
      where t.trp_id <> p_trip_id
        and t.trp_date = p_date
        and t.trp_cancelled_at is null
        and exists (
          select 1 from public.member m
          where m.mbr_user_id = p_user_id
            and (
              m.mbr_id = t.trp_driver_id
              or exists (
                select 1 from public.trip_member tm
                where tm.tmb_trip_id = t.trp_id
                  and tm.tmb_member_id = m.mbr_id
                  and not tm.tmb_is_absent
              )
            )
        )
  );
$$;

-- Whether the trip has left, at the group's time, whatever the time zone of the caller.
create function private.has_left(p_trip public.trip) returns boolean
language sql
stable
set search_path = ''
as $$
  select p_trip.trp_date + p_trip.trp_departure_time <= now() at time zone g.cpg_time_zone
    from public.carpool_group g
    where g.cpg_id = p_trip.trp_group_id;
$$;

-- The first day of the month a trip counts in: the month of its day, whenever it
-- is validated.
create function private.month_of(p_trip public.trip) returns date
language sql
immutable
set search_path = ''
as $$
  select date_trunc('month', p_trip.trp_date::timestamp)::date;
$$;

-- What each passenger pays, rounded up to the cent; the driver bears what is
-- left. Same rule as splitTripCost in packages/domain/src/trip/helper.ts, and
-- the same cases in the tests of both.
create function private.passenger_share_cents(p_price_cents integer, p_passenger_count integer)
returns integer
language sql
immutable
set search_path = ''
as $$
  -- The participants are the passengers and the driver: the price plus the number
  -- of participants less one, over the number of participants, rounds up.
  select (p_price_cents + p_passenger_count) / (p_passenger_count + 1);
$$;

-- The trip the user drives, locked until the end of the transaction, whether it
-- has left or not. Its driver is compared by user: one who left the group and came
-- back is a new member, and still drives the trips they had offered.
create function private.lock_own_trip(p_user_id uuid, p_trip_id uuid) returns public.trip
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_trip public.trip;
begin
  select t.* into v_trip
    from public.trip t
    where t.trp_id = p_trip_id
    for update;

  -- A trip of another group is reported as missing: its existence is not shown.
  if v_trip.trp_id is null or not exists (
    select 1 from public.member m
    where m.mbr_group_id = v_trip.trp_group_id
      and m.mbr_user_id = p_user_id
      and m.mbr_left_at is null
  ) then
    raise exception 'TRIP_NOT_FOUND';
  end if;

  if not exists (
    select 1 from public.member m
    where m.mbr_id = v_trip.trp_driver_id
      and m.mbr_user_id = p_user_id
  ) then
    raise exception 'NOT_DRIVER'
      using detail = 'only its driver changes, cancels or validates a trip';
  end if;

  if v_trip.trp_cancelled_at is not null then
    raise exception 'TRIP_CANCELLED';
  end if;

  return v_trip;
end;
$$;

-- The trip the user drives and may still change, locked until the end of the
-- transaction. Joins, departures and changes of one trip run one after the
-- other: the passengers counted afterwards are the ones aboard.
create or replace function private.lock_driven_trip(p_user_id uuid, p_trip_id uuid)
returns public.trip
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_trip public.trip;
begin
  v_trip := private.lock_own_trip(p_user_id, p_trip_id);

  -- now() is the start of the transaction: one that waited for the lock may still
  -- take for not left a trip whose validation has committed in the meantime.
  if v_trip.trp_validated_at is not null or private.has_left(v_trip) then
    raise exception 'TRIP_PAST'
      using detail = 'a trip no longer changes once it has left';
  end if;

  return v_trip;
end;
$$;

-- The colleagues the driver may add to the trip: the active members of its group,
-- already there on its day, that the trip does not carry yet. A person is compared
-- by user: coming back to the group gives them a second membership.
create function private.list_addable_members(p_trip_id uuid)
returns table (member_id uuid, user_id uuid)
language sql
stable
set search_path = ''
as $$
  select m.mbr_id, m.mbr_user_id
    from public.trip t
    join public.carpool_group g on g.cpg_id = t.trp_group_id
    join public.member m on m.mbr_group_id = t.trp_group_id
    where t.trp_id = p_trip_id
      and m.mbr_user_id is not null
      and m.mbr_left_at is null
      and (m.mbr_joined_at at time zone g.cpg_time_zone)::date <= t.trp_date
      and not exists (
        select 1 from public.member carried
        where carried.mbr_user_id = m.mbr_user_id
          and (
            carried.mbr_id = t.trp_driver_id
            or exists (
              select 1 from public.trip_member tm
              where tm.tmb_trip_id = t.trp_id and tm.tmb_member_id = carried.mbr_id
            )
          )
      );
$$;

-- Supabase grants execute on every new function: the app calls none of these.
revoke all on function
  private.lock_month(uuid, date, boolean),
  private.check_month_open(uuid, date),
  private.lock_closing_month(),
  private.is_in_another_car(uuid, date, uuid),
  private.has_left(public.trip),
  private.month_of(public.trip),
  private.passenger_share_cents(integer, integer),
  private.lock_own_trip(uuid, uuid),
  private.list_addable_members(uuid)
  from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Booking the shares
-- ---------------------------------------------------------------------------

-- Brings the ledger in line with the passengers who rode: an entry that no longer
-- holds is reversed, a missing one is added, the others stay as they are.
create function private.book_trip_shares(p_trip public.trip) returns void
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_month date := private.month_of(p_trip);
  v_share_cents integer;
begin
  select private.passenger_share_cents(p_trip.trp_price_cents, count(*)::integer)
    into v_share_cents
    from public.trip_member tm
    where tm.tmb_trip_id = p_trip.trp_id and not tm.tmb_is_absent;

  insert into public.ledger_entry (
    lge_group_id, lge_debtor_id, lge_creditor_id, lge_amount_cents, lge_kind,
    lge_origin_id, lge_reversed_id, lge_author_id, lge_month
  )
    select e.lge_group_id, e.lge_creditor_id, e.lge_debtor_id, e.lge_amount_cents, 'REVERSAL',
        p_trip.trp_id, e.lge_id, p_trip.trp_driver_id, e.lge_month
      from public.ledger_entry e
      where e.lge_origin_id = p_trip.trp_id
        and e.lge_kind = 'TRIP_SHARE'
        and not exists (
          select 1 from public.ledger_entry r where r.lge_reversed_id = e.lge_id
        )
        and (
          e.lge_amount_cents <> v_share_cents
          or not exists (
            select 1 from public.trip_member tm
            where tm.tmb_trip_id = p_trip.trp_id
              and tm.tmb_member_id = e.lge_debtor_id
              and not tm.tmb_is_absent
          )
        );

  insert into public.ledger_entry (
    lge_group_id, lge_debtor_id, lge_creditor_id, lge_amount_cents, lge_kind,
    lge_origin_id, lge_author_id, lge_month
  )
    select p_trip.trp_group_id, tm.tmb_member_id, p_trip.trp_driver_id, v_share_cents, 'TRIP_SHARE',
        p_trip.trp_id, p_trip.trp_driver_id, v_month
      from public.trip_member tm
      where tm.tmb_trip_id = p_trip.trp_id
        and not tm.tmb_is_absent
        and not exists (
          select 1 from public.ledger_entry e
          where e.lge_origin_id = p_trip.trp_id
            and e.lge_kind = 'TRIP_SHARE'
            and e.lge_debtor_id = tm.tmb_member_id
            and not exists (
              select 1 from public.ledger_entry r where r.lge_reversed_id = e.lge_id
            )
        );
end;
$$;

revoke all on function private.book_trip_shares(public.trip) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Functions called by the app
-- ---------------------------------------------------------------------------

-- The caller says who rode the trip they drive, for the first time or to correct
-- it. The people the app showed on the trip come split in two, those who rode
-- (p_rider_ids) and those who did not (p_absentee_ids), apart from the colleagues
-- the driver adds (p_added_ids): someone who got out just before the departure is
-- therefore never taken for a colleague to add. p_validated_at is the validation the
-- app showed, null for the first one, and p_price_cents the price it showed.
create function public.validate_trip(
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

  perform private.check_month_open(v_trip.trp_group_id, private.month_of(v_trip));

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

  perform private.book_trip_shares(v_trip);

  -- The clock rather than now(), which stands still for a whole transaction: two
  -- validations never bear the same time.
  update public.trip t
    set trp_validated_at = clock_timestamp()
    where t.trp_id = p_trip_id;
end;
$$;

-- The people the driver may count aboard on top of those already there: the
-- colleagues who are not registered, and the passengers marked absent. One whom
-- another trip already counts that day comes back as not available, without a word
-- about that trip. A first name is null once its member deleted their account.
create function public.list_trip_candidates(p_trip_id uuid)
returns table (member_id uuid, first_name text, is_available boolean)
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

  v_trip := private.lock_own_trip(v_user_id, p_trip_id);

  -- Nobody is added before the departure: the driver does not read ahead of it who
  -- already rides in another car.
  if not private.has_left(v_trip) then
    raise exception 'TRIP_NOT_LEFT'
      using detail = 'a driver says who rode once the trip has left';
  end if;

  return query
    select c.member_id,
        p.prf_first_name,
        not private.is_in_another_car(c.user_id, v_trip.trp_date, p_trip_id)
      from (
        select a.member_id, a.user_id
          from private.list_addable_members(p_trip_id) a
        union all
        select m.mbr_id, m.mbr_user_id
          from public.trip_member tm
          join public.member m on m.mbr_id = tm.tmb_member_id
          where tm.tmb_trip_id = p_trip_id and tm.tmb_is_absent
      ) c
      left join public.profile p on p.prf_user_id = c.user_id
      order by p.prf_first_name, c.member_id;
end;
$$;

-- The caller cancels the trip they drive, before it leaves or because it did not
-- take place. Same signature as before: the grants of
-- 20261228120000_edit_trip_checks.sql stay.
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

  perform private.check_month_open(v_trip.trp_group_id, private.month_of(v_trip));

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

-- The caller takes a seat, for the outward and the return journey alike, at the
-- price they saw, until the trip leaves. Same signature as before: the grants of
-- 20261229120000_seen_price_and_departure.sql stay.
create or replace function public.join_trip(p_trip_id uuid, p_price_cents integer) returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_trip public.trip;
  v_member_id uuid;
begin
  if v_user_id is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;

  -- Joins and changes of one trip run one after the other: each join counts the
  -- passengers and reads the price once the previous one has committed, so that
  -- the last seat goes once and the price compared is the one that counts.
  select t.* into v_trip
    from public.trip t
    where t.trp_id = p_trip_id
    for update;

  select m.mbr_id into v_member_id
    from public.member m
    where m.mbr_group_id = v_trip.trp_group_id
      and m.mbr_user_id = v_user_id
      and m.mbr_left_at is null;

  -- A trip of another group is reported as missing: its existence is not shown.
  if v_trip.trp_id is null or v_member_id is null then
    raise exception 'TRIP_NOT_FOUND';
  end if;

  if v_trip.trp_cancelled_at is not null then
    raise exception 'TRIP_CANCELLED';
  end if;

  -- A validated trip has left, even for a transaction that started before.
  if v_trip.trp_validated_at is not null or private.has_left(v_trip) then
    raise exception 'TRIP_PAST'
      using detail = 'once a trip has left, its driver says who rode';
  end if;

  if v_member_id = v_trip.trp_driver_id or exists (
    select 1 from public.trip_member tm
    where tm.tmb_trip_id = p_trip_id and tm.tmb_member_id = v_member_id
  ) then
    raise exception 'ALREADY_ON_TRIP';
  end if;

  perform private.lock_user_day(v_user_id, v_trip.trp_date);

  if private.is_driving_on(v_user_id, v_trip.trp_date) then
    raise exception 'ALREADY_DRIVING'
      using detail = 'a member does not take a seat the day they drive';
  end if;

  if private.is_riding_on(v_user_id, v_trip.trp_date) then
    raise exception 'ALREADY_RIDING'
      using detail = 'a member rides in one car a day at most';
  end if;

  if (
    select count(*) from public.trip_member tm where tm.tmb_trip_id = p_trip_id
  ) >= v_trip.trp_seats then
    raise exception 'TRIP_FULL';
  end if;

  -- Last, since it is the only refusal the caller can lift: by reading the new
  -- price. A missing price is refused too.
  if p_price_cents is distinct from v_trip.trp_price_cents then
    raise exception 'PRICE_CHANGED'
      using detail = 'a passenger gets in at the price they saw';
  end if;

  insert into public.trip_member (tmb_trip_id, tmb_group_id, tmb_member_id)
    values (p_trip_id, v_trip.trp_group_id, v_member_id);
end;
$$;

-- The caller gives up their seat, for the outward and the return journey alike,
-- until the trip leaves. Same signature as before: the grants of
-- 20261224120000_day_trips.sql stay.
create or replace function public.leave_trip(p_trip_id uuid) returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_trip public.trip;
  v_member_id uuid;
begin
  if v_user_id is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;

  -- Locked like join_trip does: a seat given up and a seat taken at the same
  -- time are counted one after the other.
  select t.* into v_trip
    from public.trip t
    where t.trp_id = p_trip_id
    for update;

  select m.mbr_id into v_member_id
    from public.member m
    where m.mbr_group_id = v_trip.trp_group_id
      and m.mbr_user_id = v_user_id
      and m.mbr_left_at is null;

  -- A trip of another group is reported as missing: its existence is not shown.
  if v_trip.trp_id is null or v_member_id is null then
    raise exception 'TRIP_NOT_FOUND';
  end if;

  -- The passengers of a cancelled trip stay on it, to read that it is cancelled:
  -- it no longer takes their day, so there is no seat to give up.
  if v_trip.trp_cancelled_at is not null then
    raise exception 'TRIP_CANCELLED';
  end if;

  -- A validated trip has left, even for a transaction that started before.
  if v_trip.trp_validated_at is not null or private.has_left(v_trip) then
    raise exception 'TRIP_PAST'
      using detail = 'once a trip has left, its driver says who rode';
  end if;

  delete from public.trip_member tm
    where tm.tmb_trip_id = p_trip_id
      and tm.tmb_member_id = v_member_id;

  -- The driver has no seat to give up: they are not a passenger either.
  if not found then
    raise exception 'NOT_ON_TRIP';
  end if;
end;
$$;

-- list_my_trips now tells the absentees apart and says what a validation booked:
-- the version without them goes. The columns it had are the same, so that an app
-- not updated yet still reads it.
drop function public.list_my_trips(date, date);

-- The trips of the groups the caller belongs to, from one day to another
-- included (31 days at most), with their driver and passengers. A cancelled trip
-- comes back to its passengers only. It runs as the caller (security invoker):
-- the row level security policies of TRIP, TRIP_MEMBER, MEMBER, PROFILE,
-- CARPOOL_GROUP and LEDGER_ENTRY decide what comes back. A first name is null once
-- its member deleted their account. passengers holds those who ride, or rode once
-- the trip is validated; the registered ones who did not are in absentees. The two
-- shares are the booked ones, null before the validation; the one of a passenger
-- is null as well when the driver rode alone.
create function public.list_my_trips(p_from date, p_to date)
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
          and e.lge_kind = 'TRIP_SHARE'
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

-- Supabase grants execute on new public functions to anon: only signed-in users call them.
revoke all on function
  public.validate_trip(uuid, integer, timestamptz, uuid[], uuid[], uuid[]),
  public.list_trip_candidates(uuid),
  public.list_my_trips(date, date)
  from public, anon;
grant execute on function
  public.validate_trip(uuid, integer, timestamptz, uuid[], uuid[], uuid[]),
  public.list_trip_candidates(uuid),
  public.list_my_trips(date, date)
  to authenticated;
