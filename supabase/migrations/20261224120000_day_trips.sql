-- The trips of a day: their times, leaving a trip, and reading the trips of a period.
--
-- Rules enforced here, in the database, whatever the client:
-- - a trip leaves and comes back at a time given by its driver, the return after
--   the departure, both on the trip's local day;
-- - a passenger leaves a trip up to its day included, never afterwards: a past
--   trip is what the month will settle;
-- - a member reads the trips of the groups they currently belong to only, with
--   the first names of their driver and passengers.

-- ---------------------------------------------------------------------------
-- Trip times
-- ---------------------------------------------------------------------------

-- No default: create_trip always gives both times. Adding these columns fails on
-- a table that already holds trips, which no deployed version of the app could
-- create yet.
alter table TRIP
  add column TRP_DEPARTURE_TIME time not null,
  add column TRP_RETURN_TIME time not null,
  add constraint TRIP_RETURN_AFTER_DEPARTURE check (TRP_RETURN_TIME > TRP_DEPARTURE_TIME);

-- ---------------------------------------------------------------------------
-- Functions called by the app
-- ---------------------------------------------------------------------------

-- create_trip now takes the times of the trip: the version without them goes.
drop function public.create_trip(uuid, date, integer, integer);

-- The caller offers a trip and becomes its driver.
create function public.create_trip(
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
  v_trip_id uuid;
begin
  if v_user_id is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;

  select m.mbr_id into v_member_id
    from public.member m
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

-- The caller gives up their seat, for the outward and the return journey alike.
create function public.leave_trip(p_trip_id uuid) returns void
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
  select t.trp_id, t.trp_group_id, t.trp_date, g.cpg_time_zone into v_trip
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

-- The trips of the groups the caller belongs to, from one day to another
-- included (31 days at most), with their driver and passengers. It runs as the
-- caller (security invoker): the row level security policies of TRIP,
-- TRIP_MEMBER, MEMBER, PROFILE and CARPOOL_GROUP decide what comes back. A first
-- name is null once its member deleted their account.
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
  passengers jsonb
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
      )
    from public.trip t
    join public.carpool_group g on g.cpg_id = t.trp_group_id
    join public.member d on d.mbr_id = t.trp_driver_id
    left join public.profile dp on dp.prf_user_id = d.mbr_user_id
    where t.trp_date between p_from and p_to
    order by t.trp_date, g.cpg_name, g.cpg_id, t.trp_departure_time, t.trp_id;
end;
$$;

-- Supabase grants execute on new public functions to anon: only signed-in users call them.
revoke all on function
  public.create_trip(uuid, date, integer, integer, time, time),
  public.leave_trip(uuid),
  public.list_my_trips(date, date)
  from public, anon;
grant execute on function
  public.create_trip(uuid, date, integer, integer, time, time),
  public.leave_trip(uuid),
  public.list_my_trips(date, date)
  to authenticated;
