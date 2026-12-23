-- Offering a trip from the app.
--
-- Rules enforced here, in the database, whatever the client:
-- - a trip is offered for the group's today or a later day, never a past one;
-- - a member drives one trip a day at most, and does not drive a day they ride
--   as a passenger, whatever the group of either trip;
-- - a member does not take a seat the day they drive.
--
-- The calls of one user for one day run one after the other (a transaction
-- advisory lock on the user and the day): two of them made at once, through two
-- groups, cannot both get past these checks.

-- ---------------------------------------------------------------------------
-- One trip per driver and per day
-- ---------------------------------------------------------------------------

-- A membership belongs to one group: this index covers one group, the functions
-- below cover the other groups of the same user.
create unique index TRIP_DRIVER_DATE_INDEX on TRIP (TRP_DRIVER_ID, TRP_DATE);

-- TRIP_DRIVER_DATE_INDEX starts with the driver: it serves the lookups that
-- TRIP_DRIVER_INDEX served.
drop index TRIP_DRIVER_INDEX;

-- ---------------------------------------------------------------------------
-- Functions called by the app
-- ---------------------------------------------------------------------------

-- Serialises the calls of one user for one day, until the end of the transaction.
create function private.lock_user_day(p_user_id uuid, p_date date) returns void
language sql
volatile
set search_path = ''
as $$
  select pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_user_id::text || '/' || p_date::text, 0)
  );
$$;

revoke all on function private.lock_user_day(uuid, date) from public, anon, authenticated;

-- Whether the user drives a trip that day, in any of their groups.
create function private.is_driving_on(p_user_id uuid, p_date date) returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (
    select 1
      from public.trip t
      join public.member m on m.mbr_id = t.trp_driver_id
      where m.mbr_user_id = p_user_id
        and t.trp_date = p_date
  );
$$;

-- Whether the user rides a trip that day as a passenger, in any of their groups.
create function private.is_riding_on(p_user_id uuid, p_date date) returns boolean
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
  );
$$;

revoke all on function
  private.is_driving_on(uuid, date),
  private.is_riding_on(uuid, date)
  from public, anon, authenticated;

-- The caller offers a trip and becomes its driver. Same signature as before:
-- the grants of 20261224120000_day_trips.sql stay.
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

  -- The day of the trip is the group's day, whatever the time zone of the caller.
  if p_date < (now() at time zone v_time_zone)::date then
    raise exception 'TRIP_PAST';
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

-- The caller takes a seat, for the outward and the return journey alike. Same
-- signature as before: the grants of 20261218140000_trips_and_organizations.sql stay.
create or replace function public.join_trip(p_trip_id uuid) returns void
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

  -- Joins of one trip run one after the other: each one counts the passengers
  -- once the previous one has committed, so that the last seat goes once.
  select t.trp_id, t.trp_group_id, t.trp_driver_id, t.trp_seats, t.trp_date into v_trip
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

  if (
    select count(*) from public.trip_member tm where tm.tmb_trip_id = p_trip_id
  ) >= v_trip.trp_seats then
    raise exception 'TRIP_FULL';
  end if;

  insert into public.trip_member (tmb_trip_id, tmb_group_id, tmb_member_id)
    values (p_trip_id, v_trip.trp_group_id, v_member_id);
end;
$$;
