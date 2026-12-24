-- What a person plans for their days: a typical week, applied to every week, and
-- the days that differ from it.
--
-- Rules enforced here, in the database, whatever the client:
-- - a plan is an intention: it creates no trip and registers nobody;
-- - a person has one typical week, whatever the number of their groups;
-- - nothing is copied from the typical week to the days: both are read together,
--   so that a change of the typical week shows at once on every other day;
-- - a trip always wins over the plan: the plan of a day does not change while the
--   person drives or rides that day;
-- - each person reads their own plans only. Their colleagues get, for the current
--   day alone, how many people come and who still has no seat: any other day would
--   give the typical week away.

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

-- One row per day of the week with a choice. A day without a row has no choice.
create table TYPICAL_DAY (
  TPD_USER_ID uuid not null references auth.users (id) on delete cascade,
  TPD_WEEKDAY smallint not null check (TPD_WEEKDAY between 1 and 5),
  TPD_STATUS text not null check (TPD_STATUS in ('REMOTE', 'PASSENGER', 'DRIVER')),
  primary key (TPD_USER_ID, TPD_WEEKDAY)
);

comment on column TYPICAL_DAY.TPD_WEEKDAY is 'ISO day of the week: 1 for Monday, 5 for Friday.';

-- The days that differ from the typical week, Monday to Friday as well.
create table DAY_PLAN (
  DPL_USER_ID uuid not null references auth.users (id) on delete cascade,
  DPL_DATE date not null check (extract(isodow from DPL_DATE) between 1 and 5),
  DPL_STATUS text not null check (DPL_STATUS in ('REMOTE', 'PASSENGER', 'DRIVER')),
  primary key (DPL_USER_ID, DPL_DATE)
);

-- ---------------------------------------------------------------------------
-- Private helpers
-- ---------------------------------------------------------------------------

-- The current day of a person. A plan belongs to no group: when the groups of the
-- person live in several time zones, a day is past once it is past in all of them.
-- Without a group, the time zone a new group gets by default.
create function private.today_of(p_user_id uuid) returns date
language sql
stable
set search_path = ''
as $$
  select coalesce(
    (
      select min((now() at time zone g.cpg_time_zone)::date)
        from public.member m
        join public.carpool_group g on g.cpg_id = m.mbr_group_id
        where m.mbr_user_id = p_user_id
          and m.mbr_left_at is null
    ),
    (now() at time zone 'Europe/Paris')::date
  );
$$;

-- What the person plans that day: the exception, else the typical week, else null.
create function private.planned_status_on(p_user_id uuid, p_date date) returns text
language sql
stable
set search_path = ''
as $$
  select coalesce(
    (
      select d.dpl_status
        from public.day_plan d
        where d.dpl_user_id = p_user_id and d.dpl_date = p_date
    ),
    (
      select w.tpd_status
        from public.typical_day w
        where w.tpd_user_id = p_user_id
          and w.tpd_weekday = extract(isodow from p_date)
    )
  );
$$;

-- Whether a driver said that the person, registered that day, did not ride.
create function private.is_absent_on(p_user_id uuid, p_date date) returns boolean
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
        and tm.tmb_is_absent
  );
$$;

-- The colleagues of a person who come to the office that day: how many they are,
-- and those who still look for a seat. The person is left out, and a colleague met
-- in two groups counts once.
--
-- A colleague comes when they are on a trip, whatever its group, or when they plan
-- to ride or to drive. One marked absent from a trip does not come, unless they are
-- on another one. Only a planned passenger looks for a seat: a planned driver
-- without a trip has a car.
--
-- unseated: [{ member_id, first_name }], by first name.
create function private.presence_on(p_user_id uuid, p_date date)
returns table (colleague_count integer, unseated jsonb)
language sql
stable
set search_path = ''
as $$
  with colleague as (
    select distinct on (theirs.mbr_user_id)
      theirs.mbr_user_id as user_id,
      theirs.mbr_id as member_id
    from public.member mine
    join public.member theirs on theirs.mbr_group_id = mine.mbr_group_id
    where mine.mbr_user_id = p_user_id
      and mine.mbr_left_at is null
      and theirs.mbr_user_id <> p_user_id
      and theirs.mbr_left_at is null
    order by theirs.mbr_user_id, theirs.mbr_joined_at, theirs.mbr_id
  ),
  colleague_day as (
    select
      c.user_id,
      c.member_id,
      private.is_driving_on(c.user_id, p_date)
        or private.is_riding_on(c.user_id, p_date) as is_on_trip,
      case
        when not private.is_absent_on(c.user_id, p_date)
          then private.planned_status_on(c.user_id, p_date)
      end as planned_status
    from colleague c
  )
  select
    (count(*) filter (where d.is_on_trip or d.planned_status in ('PASSENGER', 'DRIVER')))::integer,
    coalesce(
      jsonb_agg(
        jsonb_build_object('member_id', d.member_id, 'first_name', p.prf_first_name)
        order by p.prf_first_name, d.member_id
      ) filter (where not d.is_on_trip and d.planned_status = 'PASSENGER'),
      '[]'::jsonb
    )
  from colleague_day d
  left join public.profile p on p.prf_user_id = d.user_id;
$$;

revoke all on function
  private.today_of(uuid),
  private.planned_status_on(uuid, date),
  private.is_absent_on(uuid, date),
  private.presence_on(uuid, date)
  from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Functions called by the app: writing
-- ---------------------------------------------------------------------------

-- Replaces the whole typical week of the caller. p_statuses holds five values,
-- Monday first; a null one leaves its day without a choice. The days that differ
-- from the typical week keep their own plan.
create function public.save_typical_week(p_statuses text[]) returns void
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

  if array_ndims(p_statuses) is distinct from 1 or cardinality(p_statuses) <> 5 then
    raise exception 'INVALID_TYPICAL_WEEK'
      using detail = 'a typical week has five days, Monday to Friday';
  end if;

  if exists (
    select 1 from unnest(p_statuses) as s (status)
    where s.status not in ('REMOTE', 'PASSENGER', 'DRIVER')
  ) then
    raise exception 'INVALID_DAY_STATUS'
      using detail = 'a day is REMOTE, PASSENGER or DRIVER';
  end if;

  -- Two weeks saved at once run one after the other: the last one stands whole,
  -- instead of a mix of both.
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(v_user_id::text || '/typical-week', 0)
  );

  delete from public.typical_day w where w.tpd_user_id = v_user_id;

  insert into public.typical_day (tpd_user_id, tpd_weekday, tpd_status)
    select v_user_id, s.weekday, s.status
      from unnest(p_statuses) with ordinality as s (status, weekday)
      where s.status is not null;
end;
$$;

-- Plans one day of the caller, whatever their typical week says. The app shows
-- the current week and the next one: a day further than 14 days is refused.
create function public.set_day_plan(p_date date, p_status text) returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_today date;
begin
  if v_user_id is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;

  if p_status is null or p_status not in ('REMOTE', 'PASSENGER', 'DRIVER') then
    raise exception 'INVALID_DAY_STATUS'
      using detail = 'a day is REMOTE, PASSENGER or DRIVER';
  end if;

  v_today := private.today_of(v_user_id);

  if p_date is null or extract(isodow from p_date) > 5 or p_date > v_today + 14 then
    raise exception 'INVALID_DAY'
      using detail = 'a planned day is a weekday, 14 days ahead at most';
  end if;

  if p_date < v_today then
    raise exception 'DAY_PAST'
      using detail = 'a past day is no longer planned';
  end if;

  -- The same lock as the functions that offer a trip or take a seat: a plan and a
  -- trip of the same day do not cross.
  perform private.lock_user_day(v_user_id, p_date);

  if private.is_driving_on(v_user_id, p_date) then
    raise exception 'ALREADY_DRIVING'
      using detail = 'the trip of the day wins over its plan';
  end if;

  if private.is_riding_on(v_user_id, p_date) then
    raise exception 'ALREADY_RIDING'
      using detail = 'the trip of the day wins over its plan';
  end if;

  -- No scheduled job cleans the table: each change removes the past days of its
  -- author.
  delete from public.day_plan d
    where d.dpl_user_id = v_user_id and d.dpl_date < v_today;

  insert into public.day_plan (dpl_user_id, dpl_date, dpl_status)
    values (v_user_id, p_date, p_status)
    on conflict (dpl_user_id, dpl_date) do update set dpl_status = excluded.dpl_status;
end;
$$;

-- ---------------------------------------------------------------------------
-- Functions called by the app: reading
-- ---------------------------------------------------------------------------

-- The typical week of the caller, one row per day with a choice: no row at all
-- until they save one. It runs as the caller (security invoker), like the next
-- one: the policies below decide what comes back.
create function public.list_my_typical_days()
returns table (weekday integer, status text)
language sql
stable
security invoker
set search_path = ''
as $$
  select w.tpd_weekday::integer, w.tpd_status
    from public.typical_day w
    where w.tpd_user_id = (select auth.uid())
    order by w.tpd_weekday;
$$;

-- What the caller plans from one day to another included (31 days at most): one
-- row per weekday, its status null without a choice. is_exception tells a day set
-- on its own from a day that follows the typical week. The trips are not read here:
-- the app puts them, from list_my_trips, before the plan.
create function public.list_my_day_plans(p_from date, p_to date)
returns table (plan_date date, status text, is_exception boolean)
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
      p_from + n.day_offset,
      coalesce(d.dpl_status, w.tpd_status),
      d.dpl_status is not null
    from generate_series(0, p_to - p_from) as n (day_offset)
    left join public.day_plan d
      on d.dpl_user_id = v_user_id
      and d.dpl_date = p_from + n.day_offset
    left join public.typical_day w
      on w.tpd_user_id = v_user_id
      and w.tpd_weekday = extract(isodow from p_from + n.day_offset)
    where extract(isodow from p_from + n.day_offset) <= 5
    order by n.day_offset;
end;
$$;

-- The colleagues of the caller who come today, across the groups they currently
-- belong to: see private.presence_on. Security definer, since the caller cannot
-- read the plans of others; it takes no day, so that nobody reads them day by day.
create function public.get_today_presence()
returns table (colleague_count integer, unseated jsonb)
language sql
stable
security definer
set search_path = ''
as $$
  select p.colleague_count, p.unseated
    from private.presence_on(auth.uid(), private.today_of(auth.uid())) p;
$$;

-- Supabase grants execute on new public functions to anon: only signed-in users call them.
revoke all on function
  public.save_typical_week(text[]),
  public.set_day_plan(date, text),
  public.list_my_typical_days(),
  public.list_my_day_plans(date, date),
  public.get_today_presence()
  from public, anon;
grant execute on function
  public.save_typical_week(text[]),
  public.set_day_plan(date, text),
  public.list_my_typical_days(),
  public.list_my_day_plans(date, date),
  public.get_today_presence()
  to authenticated;

-- ---------------------------------------------------------------------------
-- Row level security and privileges: the app only reads its own rows
-- ---------------------------------------------------------------------------

alter table TYPICAL_DAY enable row level security;
alter table DAY_PLAN enable row level security;

create policy TYPICAL_DAY_SELECT_OWN on TYPICAL_DAY
  for select to authenticated
  using (tpd_user_id = (select auth.uid()));
create policy DAY_PLAN_SELECT_OWN on DAY_PLAN
  for select to authenticated
  using (dpl_user_id = (select auth.uid()));

revoke all on TYPICAL_DAY, DAY_PLAN from anon, authenticated;
grant select on TYPICAL_DAY, DAY_PLAN to authenticated;
