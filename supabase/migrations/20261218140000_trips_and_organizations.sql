-- Trips, their passengers, organizations above groups, and the entitlement check.
--
-- Rules enforced here, in the database, whatever the client:
-- - a trip is a round trip on one local day: one seat covers both ways;
-- - a trip costs 1 € to 30 € and counts 9 participants at most (the driver and
--   up to 8 passengers): this floor keeps the driver's share positive or zero;
-- - a trip never takes more passengers than its seats, even when members join at
--   the same time: joins of one trip run one after the other;
-- - a member reads the trips of the groups they currently belong to only;
-- - the app still writes no table directly: every write goes through a function.
--
-- Booking the shares of a trip in the ledger is not done here: it comes with the
-- trip lifecycle, once a trip can no longer change.

-- ---------------------------------------------------------------------------
-- Organizations
-- ---------------------------------------------------------------------------

-- An employer or a site above several groups. A group belongs to at most one,
-- and most groups to none.
create table ORGANIZATION (
  ORG_ID uuid primary key default gen_random_uuid(),
  ORG_NAME text not null check (
    char_length(ORG_NAME) between 1 and 120 and ORG_NAME = btrim(ORG_NAME)
  ),
  ORG_CREATED_AT timestamptz not null default now()
);

alter table CARPOOL_GROUP
  add column CPG_ORGANIZATION_ID uuid references ORGANIZATION (ORG_ID) on delete restrict;

create index CARPOOL_GROUP_ORGANIZATION_INDEX on CARPOOL_GROUP (CPG_ORGANIZATION_ID);

-- ---------------------------------------------------------------------------
-- Trips
-- ---------------------------------------------------------------------------

-- TRP_DATE is the local day of the trip, in the time zone of its group.
-- TRP_SEATS counts the passenger seats offered, the driver excluded.
create table TRIP (
  TRP_ID uuid primary key default gen_random_uuid(),
  TRP_GROUP_ID uuid not null references CARPOOL_GROUP (CPG_ID) on delete restrict,
  TRP_DRIVER_ID uuid not null,
  TRP_DATE date not null,
  TRP_PRICE_CENTS integer not null check (TRP_PRICE_CENTS between 100 and 3000),
  TRP_SEATS integer not null check (TRP_SEATS between 1 and 8),
  TRP_CREATED_AT timestamptz not null default now(),
  -- Target of the composite foreign key that keeps passengers in the trip's group.
  unique (TRP_ID, TRP_GROUP_ID),
  foreign key (TRP_DRIVER_ID, TRP_GROUP_ID) references MEMBER (MBR_ID, MBR_GROUP_ID)
);

create index TRIP_GROUP_DATE_INDEX on TRIP (TRP_GROUP_ID, TRP_DATE);
create index TRIP_DRIVER_INDEX on TRIP (TRP_DRIVER_ID);

-- One row per passenger of a trip. The driver is not a row: TRP_DRIVER_ID.
create table TRIP_MEMBER (
  TMB_TRIP_ID uuid not null,
  TMB_GROUP_ID uuid not null,
  TMB_MEMBER_ID uuid not null,
  TMB_JOINED_AT timestamptz not null default now(),
  primary key (TMB_TRIP_ID, TMB_MEMBER_ID),
  -- Trip and passenger belong to the same group.
  foreign key (TMB_TRIP_ID, TMB_GROUP_ID) references TRIP (TRP_ID, TRP_GROUP_ID) on delete restrict,
  foreign key (TMB_MEMBER_ID, TMB_GROUP_ID) references MEMBER (MBR_ID, MBR_GROUP_ID)
);

create index TRIP_MEMBER_MEMBER_INDEX on TRIP_MEMBER (TMB_MEMBER_ID);

-- ---------------------------------------------------------------------------
-- Private helpers
-- ---------------------------------------------------------------------------

-- Security definer: the policy of ORGANIZATION reads CARPOOL_GROUP and MEMBER.
create function private.is_organization_member(p_organization_id uuid) returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.carpool_group g
    join public.member m on m.mbr_group_id = g.cpg_id
    where g.cpg_organization_id = p_organization_id
      and m.mbr_user_id = (select auth.uid())
      and m.mbr_left_at is null
  );
$$;

-- Whether a scope ('GROUP' or 'ORGANIZATION') may use a feature
-- ('EMPLOYER_STATEMENT'). Every scope may use every feature until plans exist:
-- server functions already ask, so that a plan only changes this function.
create function private.can_use(p_scope_kind text, p_scope_id uuid, p_feature text) returns boolean
language sql
stable
set search_path = ''
as $$
  select true;
$$;

revoke all on function
  private.is_organization_member(uuid),
  private.can_use(text, uuid, text)
  from public, anon, authenticated;
grant execute on function private.is_organization_member(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Functions called by the app
-- ---------------------------------------------------------------------------

-- The caller offers a trip and becomes its driver.
create function public.create_trip(
  p_group_id uuid,
  p_date date,
  p_price_cents integer,
  p_seats integer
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

  insert into public.trip (trp_group_id, trp_driver_id, trp_date, trp_price_cents, trp_seats)
    values (p_group_id, v_member_id, p_date, p_price_cents, p_seats)
    returning trp_id into v_trip_id;

  return v_trip_id;
end;
$$;

-- The caller takes a seat, for the outward and the return journey alike.
create function public.join_trip(p_trip_id uuid) returns void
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
  select t.trp_id, t.trp_group_id, t.trp_driver_id, t.trp_seats into v_trip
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

  if (
    select count(*) from public.trip_member tm where tm.tmb_trip_id = p_trip_id
  ) >= v_trip.trp_seats then
    raise exception 'TRIP_FULL';
  end if;

  insert into public.trip_member (tmb_trip_id, tmb_group_id, tmb_member_id)
    values (p_trip_id, v_trip.trp_group_id, v_member_id);
end;
$$;

-- Supabase grants execute on new public functions to anon: only signed-in users call them.
revoke all on function
  public.create_trip(uuid, date, integer, integer),
  public.join_trip(uuid)
  from public, anon;
grant execute on function
  public.create_trip(uuid, date, integer, integer),
  public.join_trip(uuid)
  to authenticated;

-- ---------------------------------------------------------------------------
-- Row level security and privileges: the app only reads
-- ---------------------------------------------------------------------------

alter table ORGANIZATION enable row level security;
alter table TRIP enable row level security;
alter table TRIP_MEMBER enable row level security;

create policy ORGANIZATION_SELECT_MEMBER on ORGANIZATION
  for select to authenticated
  using (private.is_organization_member(org_id));
create policy TRIP_SELECT_MEMBER on TRIP
  for select to authenticated
  using (private.is_active_member(trp_group_id));
create policy TRIP_MEMBER_SELECT_MEMBER on TRIP_MEMBER
  for select to authenticated
  using (private.is_active_member(tmb_group_id));

revoke all on ORGANIZATION, TRIP, TRIP_MEMBER from anon, authenticated;
grant select on ORGANIZATION, TRIP, TRIP_MEMBER to authenticated;
