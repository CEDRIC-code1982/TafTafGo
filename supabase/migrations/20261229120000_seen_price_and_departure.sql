-- Two refusals the app cannot decide alone, since only the server knows the
-- price and the time that count:
--   - a passenger gets in at the price they saw. A driver may change the price
--     while nobody is aboard, so the first passenger could otherwise take their
--     seat at a price they never read;
--   - a trip is not offered for a departure already past. Its driver could
--     neither change nor cancel it, since both stop at the departure time.

-- ---------------------------------------------------------------------------
-- Offering a trip
-- ---------------------------------------------------------------------------

-- Same signature as before: the grants of 20261224120000_day_trips.sql stay.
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

  select m.mbr_id, g.cpg_time_zone into v_member_id, v_time_zone
    from public.member m
    join public.carpool_group g on g.cpg_id = m.mbr_group_id
    where m.mbr_group_id = p_group_id
      and m.mbr_user_id = v_user_id
      and m.mbr_left_at is null;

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

-- ---------------------------------------------------------------------------
-- Taking a seat
-- ---------------------------------------------------------------------------

-- Dropped rather than kept beside the new one: it would still let a passenger in
-- without the price they saw.
drop function public.join_trip(uuid);

-- The caller takes a seat, for the outward and the return journey alike, at the
-- price they saw.
create function public.join_trip(p_trip_id uuid, p_price_cents integer) returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_trip record;
  v_member_id uuid;
begin
  if v_user_id is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;

  -- Joins and changes of one trip run one after the other: each join counts the
  -- passengers and reads the price once the previous one has committed, so that
  -- the last seat goes once and the price compared is the one that counts.
  select t.trp_id, t.trp_group_id, t.trp_driver_id, t.trp_seats, t.trp_date,
      t.trp_price_cents, t.trp_cancelled_at, g.cpg_time_zone
    into v_trip
    from public.trip t
    join public.carpool_group g on g.cpg_id = t.trp_group_id
    where t.trp_id = p_trip_id
    for update of t;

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

  -- The day of the trip is the group's day, whatever the time zone of the caller.
  if v_trip.trp_date < (now() at time zone v_trip.cpg_time_zone)::date then
    raise exception 'TRIP_PAST';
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

revoke all on function public.join_trip(uuid, integer) from public, anon;
grant execute on function public.join_trip(uuid, integer) to authenticated;
