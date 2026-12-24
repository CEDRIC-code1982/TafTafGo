-- Leaving a group, or being removed from it by its admin.
--
-- A departure never leaves a debt nor a car behind: it is refused as long as the
-- person has a trip to come, a past trip awaiting its validation, a balance in a
-- month still open, or a transfer nobody confirmed. Their stay is ended, never
-- deleted: the history of the group keeps their name and their shares.
--
-- Locks, always taken in this order: the group, then the member who departs. What
-- could put this member in a trip or in the ledger (create_trip, join_trip,
-- validate_trip) holds their row, shared, until its own transaction ends: a
-- departure waits for it and then reads what it wrote, or goes first and is seen.

-- ---------------------------------------------------------------------------
-- What holds a person in the group
-- ---------------------------------------------------------------------------

-- Refuses the departure of a member who still has something to settle. A person is
-- checked over all their stays in the group: a former stay may still owe. A deleted
-- account no longer tells its stays apart from those of others: only the given one
-- is checked.
--
-- Volatile, and one statement per check, in this order: a trip becomes past, then
-- validated, then a balance, then a transfer. Whatever moves on between two checks
-- is still caught by the next one.
create function private.check_departure(p_member public.member) returns void
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_time_zone text;
  v_stay_ids uuid[];
begin
  select g.cpg_time_zone into v_time_zone
    from public.carpool_group g
    where g.cpg_id = p_member.mbr_group_id;

  v_stay_ids := array(
    select m.mbr_id
      from public.member m
      where m.mbr_group_id = p_member.mbr_group_id
        and (m.mbr_id = p_member.mbr_id or m.mbr_user_id = p_member.mbr_user_id)
  );

  -- A driver with nobody aboard yet is held too: the trip is offered to the group.
  if exists (
    select 1 from public.trip t
    where t.trp_group_id = p_member.mbr_group_id
      and t.trp_cancelled_at is null
      and t.trp_validated_at is null
      and not private.has_left(t)
      and (
        t.trp_driver_id = any (v_stay_ids)
        or exists (
          select 1 from public.trip_member tm
          where tm.tmb_trip_id = t.trp_id and tm.tmb_member_id = any (v_stay_ids)
        )
      )
  ) then
    raise exception 'TRIP_UPCOMING'
      using detail = 'a member leaves once no trip of theirs is to come';
  end if;

  -- Only a trip that can still be validated: a forgotten one ends up out of reach,
  -- and holds nobody for ever. A driver who carried nobody has nothing to validate.
  if exists (
    select 1 from public.trip t
    where t.trp_group_id = p_member.mbr_group_id
      and t.trp_cancelled_at is null
      and t.trp_validated_at is null
      and private.has_left(t)
      and exists (
        select 1 from public.trip_member tm
        where tm.tmb_trip_id = t.trp_id
          and (t.trp_driver_id = any (v_stay_ids) or tm.tmb_member_id = any (v_stay_ids))
      )
      and (
        private.is_late_validation_open(t.trp_date, v_time_zone)
        or not exists (
          select 1 from public.month_closing c
          where c.mcl_group_id = t.trp_group_id and c.mcl_month = private.month_of(t)
        )
      )
  ) then
    raise exception 'TRIP_TO_VALIDATE'
      using detail = 'a member leaves once their past trips are validated or cancelled';
  end if;

  if exists (
    select 1
      from public.member_month_share s
      join private.list_open_months(p_member.mbr_group_id, now()) o on o.month = s.mms_month
      where s.mms_group_id = p_member.mbr_group_id
        and s.mms_member_id = any (v_stay_ids)
      group by s.mms_month
      having sum(s.mms_net_cents) <> 0
  ) then
    raise exception 'BALANCE_NOT_SETTLED'
      using detail = 'a member leaves with a zero balance in every open month';
  end if;

  if exists (
    select 1 from public.transfer t
    where t.trf_group_id = p_member.mbr_group_id
      and t.trf_confirmed_at is null
      and (t.trf_debtor_id = any (v_stay_ids) or t.trf_creditor_id = any (v_stay_ids))
  ) then
    raise exception 'TRANSFER_PENDING'
      using detail = 'a member leaves once every transfer of theirs is confirmed';
  end if;
end;
$$;

-- Supabase grants execute on every new function: the app does not call this one.
revoke all on function private.check_departure(public.member) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Leaving, removing
-- ---------------------------------------------------------------------------

-- The caller leaves the group. The admin names the member who replaces them, unless
-- nobody is left to: a group never stays without an admin. The last one to leave
-- takes the invitation codes with them, so that nobody joins an empty group.
-- Members whose account is deleted neither replace the admin nor keep a group alive.
create function public.leave_group(p_group_id uuid, p_successor_id uuid) returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_member public.member;
  v_other_ids uuid[];
begin
  if v_user_id is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;

  -- Joins and departures of one group run one after the other.
  perform 1 from public.carpool_group g where g.cpg_id = p_group_id for no key update;

  select m.* into v_member
    from public.member m
    where m.mbr_group_id = p_group_id
      and m.mbr_user_id = v_user_id
      and m.mbr_left_at is null
    for no key update;

  if v_member.mbr_id is null then
    raise exception 'NOT_MEMBER';
  end if;

  perform private.check_departure(v_member);

  v_other_ids := array(
    select m.mbr_id
      from public.member m
      where m.mbr_group_id = p_group_id
        and m.mbr_id <> v_member.mbr_id
        and m.mbr_user_id is not null
        and m.mbr_left_at is null
  );

  if p_successor_id is not null then
    if v_member.mbr_role <> 'ADMIN' then
      raise exception 'NOT_ADMIN'
        using detail = 'only the admin names who replaces them';
    end if;

    if p_successor_id <> all (v_other_ids) then
      raise exception 'SUCCESSOR_NOT_FOUND'
        using detail = 'the admin is replaced by a current member of the group';
    end if;

    -- The number of groups a person runs is capped when they create one, not here:
    -- being named must not depend on groups the admin cannot see.
    update public.member m
      set mbr_role = 'ADMIN'
      where m.mbr_id = p_successor_id;
  elsif v_member.mbr_role = 'ADMIN' and cardinality(v_other_ids) > 0 and not exists (
    select 1 from public.member m
    where m.mbr_id = any (v_other_ids) and m.mbr_role = 'ADMIN'
  ) then
    raise exception 'SUCCESSOR_REQUIRED'
      using detail = 'the admin names who replaces them before leaving';
  end if;

  update public.member m
    set mbr_left_at = clock_timestamp()
    where m.mbr_id = v_member.mbr_id;

  if cardinality(v_other_ids) = 0 then
    update public.invitation_code i
      set icd_revoked_at = clock_timestamp()
      where i.icd_group_id = p_group_id and i.icd_revoked_at is null;
  end if;
end;
$$;

-- The admin removes a member, under the same conditions as if they left themselves.
-- A member whose account is deleted is removed the same way.
create function public.remove_member(p_member_id uuid) returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_group_id uuid;
  v_caller public.member;
  v_member public.member;
begin
  if v_user_id is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;

  select m.mbr_group_id into v_group_id
    from public.member m
    where m.mbr_id = p_member_id;

  perform 1 from public.carpool_group g where g.cpg_id = v_group_id for no key update;

  select m.* into v_caller
    from public.member m
    where m.mbr_group_id = v_group_id
      and m.mbr_user_id = v_user_id
      and m.mbr_left_at is null;

  -- A member of another group is reported as missing: their existence is not shown.
  if v_caller.mbr_id is null then
    raise exception 'MEMBER_NOT_FOUND';
  end if;

  if v_caller.mbr_role <> 'ADMIN' then
    raise exception 'NOT_ADMIN';
  end if;

  if v_caller.mbr_id = p_member_id then
    raise exception 'CANNOT_REMOVE_SELF'
      using detail = 'the admin leaves with leave_group, which asks who replaces them';
  end if;

  select m.* into v_member
    from public.member m
    where m.mbr_id = p_member_id and m.mbr_left_at is null
    for no key update;

  if v_member.mbr_id is null then
    raise exception 'MEMBER_NOT_FOUND';
  end if;

  perform private.check_departure(v_member);

  update public.member m
    set mbr_left_at = clock_timestamp()
    where m.mbr_id = v_member.mbr_id;
end;
$$;

-- Supabase grants execute on new public functions to anon: only signed-in users call them.
revoke all on function
  public.leave_group(uuid, uuid),
  public.remove_member(uuid)
  from public, anon;
grant execute on function
  public.leave_group(uuid, uuid),
  public.remove_member(uuid)
  to authenticated;

-- ---------------------------------------------------------------------------
-- Trips written while a member departs
-- ---------------------------------------------------------------------------

-- Same function as in 20261229120000_seen_price_and_departure.sql, but the member who
-- drives is held until the trip is offered. Same signature: the grants stay.
create or replace function public.create_trip(
  p_group_id uuid,
  p_date date,
  p_price_cents integer,
  p_seats integer,
  p_departure_time time,
  p_return_time time
) returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_member_id uuid;
  v_time_zone text;
  v_trip_id uuid;
begin
  if v_user_id is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;

  -- A departure under way is waited for; once committed, the row no longer matches.
  select m.mbr_id, g.cpg_time_zone into v_member_id, v_time_zone
    from public.member m
    join public.carpool_group g on g.cpg_id = m.mbr_group_id
    where m.mbr_group_id = p_group_id
      and m.mbr_user_id = v_user_id
      and m.mbr_left_at is null
    for share of m;

  if v_member_id is null then
    raise exception 'NOT_MEMBER';
  end if;

  if p_date is null then
    raise exception 'INVALID_TRIP_DATE';
  end if;

  if p_price_cents is null or p_price_cents not between 100 and 3000 then
    raise exception 'INVALID_TRIP_PRICE'
      using detail = 'a trip costs 100 to 3000 cents';
  end if;

  if p_seats is null or p_seats not between 1 and 8 then
    raise exception 'INVALID_SEATS'
      using detail = 'a trip offers 1 to 8 passenger seats';
  end if;

  if p_departure_time is null or p_return_time is null or p_return_time <= p_departure_time then
    raise exception 'INVALID_TRIP_TIMES'
      using detail = 'a trip comes back after it leaves, on the same day';
  end if;

  -- The day and the times of the trip are the group's, whatever the time zone of the caller.
  if p_date < (now() at time zone v_time_zone)::date then
    raise exception 'TRIP_PAST';
  end if;

  if p_date + p_departure_time <= now() at time zone v_time_zone then
    raise exception 'DEPARTURE_PAST'
      using detail = 'a trip is offered before it leaves';
  end if;

  perform private.lock_user_day(v_user_id, p_date);

  if private.is_driving_on(v_user_id, p_date) then
    raise exception 'ALREADY_DRIVING'
      using detail = 'a member drives one trip a day at most';
  end if;

  if private.is_riding_on(v_user_id, p_date) then
    raise exception 'ALREADY_RIDING'
      using detail = 'a member does not drive the day they ride as a passenger';
  end if;

  insert into public.trip (
    trp_group_id, trp_driver_id, trp_date, trp_price_cents, trp_seats,
    trp_departure_time, trp_return_time
  )
    values (
      p_group_id, v_member_id, p_date, p_price_cents, p_seats,
      p_departure_time, p_return_time
    )
    returning trp_id into v_trip_id;

  return v_trip_id;
end;
$$;

-- Same function as in 20261230120000_validate_trip.sql, but the member who gets in is
-- held until they are aboard. Same signature: the grants stay.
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

  -- A departure under way is waited for; once committed, the row no longer matches.
  select m.mbr_id into v_member_id
    from public.member m
    where m.mbr_group_id = v_trip.trp_group_id
      and m.mbr_user_id = v_user_id
      and m.mbr_left_at is null
    for share;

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

-- Same function as in 20270102120000_month_closing.sql, but for the people who left the
-- group: they left with everything settled, and a correction must not give them a new
-- balance that nobody could settle with them. Same signature: the grants stay.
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
  v_aboard_count integer;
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

  -- Everyone whose balance may change is held, always in the same order: their
  -- departures wait for the shares booked below, or are seen by the checks.
  perform 1
    from public.member m
    where m.mbr_group_id = v_trip.trp_group_id
      and (
        m.mbr_user_id = v_user_id
        or m.mbr_id = any (v_added_ids)
        or exists (
          select 1 from public.trip_member tm
          where tm.tmb_trip_id = p_trip_id and tm.tmb_member_id = m.mbr_id
        )
      )
    order by m.mbr_id
    for share;

  if not exists (
    select 1 from public.member m
    where m.mbr_group_id = v_trip.trp_group_id
      and m.mbr_user_id = v_user_id
      and m.mbr_left_at is null
  ) then
    raise exception 'TRIP_NOT_FOUND';
  end if;

  if p_validated_at is distinct from v_trip.trp_validated_at then
    raise exception 'VALIDATION_CHANGED'
      using detail = 'the trip was validated since the driver read it';
  end if;

  -- Everyone the trip carries is on one of the two lists, once, and nobody else
  -- is. A null in a list is counted and matches nobody: it is refused here.
  select count(*),
      count(*) filter (where tm.tmb_member_id = any (v_rider_ids || v_absentee_ids)),
      count(*) filter (where not tm.tmb_is_absent)
    into v_listed_count, v_known_count, v_aboard_count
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

  -- The share of someone who left stays as it was: they neither get aboard nor out,
  -- and nobody else does while they are aboard, since the price would be shared by
  -- more or fewer people. A first validation is not concerned: it books their only
  -- share. Someone who came back since is a member like the others.
  if v_trip.trp_validated_at is not null and exists (
    select 1
      from public.trip_member tm
      join public.member m on m.mbr_id = tm.tmb_member_id
      where tm.tmb_trip_id = p_trip_id
        and m.mbr_left_at is not null
        and not exists (
          select 1 from public.member again
          where again.mbr_group_id = m.mbr_group_id
            and again.mbr_user_id = m.mbr_user_id
            and again.mbr_left_at is null
        )
        and (
          tm.tmb_is_absent = (tm.tmb_member_id = any (v_rider_ids))
          or (
            not tm.tmb_is_absent
            and cardinality(v_rider_ids) + cardinality(v_added_ids) <> v_aboard_count
          )
        )
  ) then
    raise exception 'PASSENGER_LEFT'
      using detail = 'a correction does not change the share of someone who left the group';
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
