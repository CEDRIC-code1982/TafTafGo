-- Changing or cancelling a trip from the app.
--
-- Rules enforced here, in the database, whatever the client:
-- - only the driver changes or cancels their trip, until it leaves, in the time
--   zone of the group;
-- - the group and the day of a trip never change: its driver cancels it and
--   offers another one;
-- - the price no longer changes once a passenger is aboard: they took their seat
--   at that price;
-- - the seats never go below the passengers aboard;
-- - a cancelled trip is kept, with its passengers, who still read it; nobody
--   else does, and it no longer takes the day of anyone;
-- - a passenger takes a seat on a trip of today or later, one car a day at most.

-- ---------------------------------------------------------------------------
-- Cancelled trips
-- ---------------------------------------------------------------------------

alter table TRIP add column TRP_CANCELLED_AT timestamptz;

comment on column TRIP.TRP_CANCELLED_AT is
  'When the driver cancelled the trip, null while it stands. A cancelled trip costs nothing to anyone: whatever books the shares of trips must leave it out.';

-- One trip per driver and per day, the cancelled ones left out: the driver may
-- offer another trip that day.
drop index TRIP_DRIVER_DATE_INDEX;
create unique index TRIP_DRIVER_DATE_INDEX on TRIP (TRP_DRIVER_ID, TRP_DATE)
  where TRP_CANCELLED_AT is null;

-- ---------------------------------------------------------------------------
-- Checks shared by the functions below
-- ---------------------------------------------------------------------------

-- Whether the user drives a trip that day, in any of their groups.
create or replace function private.is_driving_on(p_user_id uuid, p_date date) returns boolean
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
        and t.trp_cancelled_at is null
  );
$$;

-- Whether the user rides a trip that day as a passenger, in any of their groups.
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
  );
$$;

-- The trip the user drives and may still change, locked until the end of the
-- transaction. Joins, departures and changes of one trip run one after the
-- other: the passengers counted afterwards are the ones aboard.
create function private.lock_driven_trip(p_user_id uuid, p_trip_id uuid) returns public.trip
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_trip public.trip;
  v_member_id uuid;
  v_time_zone text;
begin
  select t.* into v_trip
    from public.trip t
    where t.trp_id = p_trip_id
    for update;

  select m.mbr_id, g.cpg_time_zone into v_member_id, v_time_zone
    from public.member m
    join public.carpool_group g on g.cpg_id = m.mbr_group_id
    where m.mbr_group_id = v_trip.trp_group_id
      and m.mbr_user_id = p_user_id
      and m.mbr_left_at is null;

  -- A trip of another group is reported as missing: its existence is not shown.
  if v_trip.trp_id is null or v_member_id is null then
    raise exception 'TRIP_NOT_FOUND';
  end if;

  if v_member_id <> v_trip.trp_driver_id then
    raise exception 'NOT_DRIVER'
      using detail = 'only its driver changes or cancels a trip';
  end if;

  if v_trip.trp_cancelled_at is not null then
    raise exception 'TRIP_CANCELLED';
  end if;

  -- The trip leaves at the group's time, whatever the time zone of the caller.
  if v_trip.trp_date + v_trip.trp_departure_time <= now() at time zone v_time_zone then
    raise exception 'TRIP_PAST'
      using detail = 'a trip no longer changes once it has left';
  end if;

  return v_trip;
end;
$$;

revoke all on function private.lock_driven_trip(uuid, uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Functions called by the app
-- ---------------------------------------------------------------------------

-- The caller changes the trip they drive: its times, its seats, and its price
-- while nobody is aboard.
create function public.update_trip(
  p_trip_id uuid,
  p_price_cents integer,
  p_seats integer,
  p_departure_time time,
  p_return_time time
) returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_trip public.trip;
  v_passenger_count integer;
begin
  if v_user_id is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;

  v_trip := private.lock_driven_trip(v_user_id, p_trip_id);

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

  select count(*) into v_passenger_count
    from public.trip_member tm
    where tm.tmb_trip_id = p_trip_id;

  if v_passenger_count > 0 and p_price_cents <> v_trip.trp_price_cents then
    raise exception 'PRICE_LOCKED'
      using detail = 'the price no longer changes once a passenger is aboard';
  end if;

  if p_seats < v_passenger_count then
    raise exception 'SEATS_TAKEN'
      using detail = 'a trip keeps a seat for each passenger aboard';
  end if;

  update public.trip t
    set trp_price_cents = p_price_cents,
        trp_seats = p_seats,
        trp_departure_time = p_departure_time,
        trp_return_time = p_return_time
    where t.trp_id = p_trip_id;
end;
$$;

-- The caller cancels the trip they drive. Its passengers stay on it, so that
-- they read that it is cancelled.
create function public.cancel_trip(p_trip_id uuid) returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;

  perform private.lock_driven_trip(v_user_id, p_trip_id);

  update public.trip t
    set trp_cancelled_at = now()
    where t.trp_id = p_trip_id;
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
  select t.trp_id, t.trp_group_id, t.trp_driver_id, t.trp_seats, t.trp_date,
      t.trp_cancelled_at, g.cpg_time_zone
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

  insert into public.trip_member (tmb_trip_id, tmb_group_id, tmb_member_id)
    values (p_trip_id, v_trip.trp_group_id, v_member_id);
end;
$$;

-- The caller gives up their seat, for the outward and the return journey alike.
-- Same signature as before: the grants of 20261224120000_day_trips.sql stay.
create or replace function public.leave_trip(p_trip_id uuid) returns void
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

  -- Locked like join_trip does: a seat given up and a seat taken at the same
  -- time are counted one after the other.
  select t.trp_id, t.trp_group_id, t.trp_date, t.trp_cancelled_at, g.cpg_time_zone into v_trip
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

  -- The passengers of a cancelled trip stay on it, to read that it is cancelled:
  -- it no longer takes their day, so there is no seat to give up.
  if v_trip.trp_cancelled_at is not null then
    raise exception 'TRIP_CANCELLED';
  end if;

  -- The day of the trip is the group's day, whatever the time zone of the caller.
  if v_trip.trp_date < (now() at time zone v_trip.cpg_time_zone)::date then
    raise exception 'TRIP_PAST';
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

-- list_my_trips now says whether a trip is cancelled: the version without it goes.
drop function public.list_my_trips(date, date);

-- The trips of the groups the caller belongs to, from one day to another
-- included (31 days at most), with their driver and passengers. A cancelled trip
-- comes back to its passengers only. It runs as the caller (security invoker):
-- the row level security policies of TRIP, TRIP_MEMBER, MEMBER, PROFILE and
-- CARPOOL_GROUP decide what comes back. A first name is null once its member
-- deleted their account.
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
  is_cancelled boolean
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
      coalesce(
        (
          select jsonb_agg(
            jsonb_build_object(
              'member_id', tm.tmb_member_id,
              'first_name', pp.prf_first_name,
              'is_me', coalesce(pm.mbr_user_id = v_user_id, false)
            )
            order by tm.tmb_joined_at, tm.tmb_member_id
          )
          from public.trip_member tm
          join public.member pm on pm.mbr_id = tm.tmb_member_id
          left join public.profile pp on pp.prf_user_id = pm.mbr_user_id
          where tm.tmb_trip_id = t.trp_id
        ),
        '[]'::jsonb
      ),
      t.trp_cancelled_at is not null
    from public.trip t
    join public.carpool_group g on g.cpg_id = t.trp_group_id
    join public.member d on d.mbr_id = t.trp_driver_id
    left join public.profile dp on dp.prf_user_id = d.mbr_user_id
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
  public.update_trip(uuid, integer, integer, time, time),
  public.cancel_trip(uuid),
  public.list_my_trips(date, date)
  from public, anon;
grant execute on function
  public.update_trip(uuid, integer, integer, time, time),
  public.cancel_trip(uuid),
  public.list_my_trips(date, date)
  to authenticated;
