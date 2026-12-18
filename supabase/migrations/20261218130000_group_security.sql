-- Profiles, invitation codes and the server functions that create and join groups.
--
-- Rules enforced here, in the database, whatever the client:
-- - the app still writes no table directly: every write goes through a function below;
-- - an invitation code is 8 symbols drawn by a cryptographic generator from an
--   alphabet without ambiguous characters, and a group has one active code at a time;
-- - a regenerated code replaces the previous one at once;
-- - wrong codes are throttled per account and per device, and every failure is logged;
-- - the preview of a group, given for a valid code only, shows its name, its number
--   of members and a few first names: never an e-mail, an amount nor a schedule.
--
-- Errors raised by these functions are stable codes (PROFILE_REQUIRED, NOT_ADMIN…).
-- A wrong or throttled code is returned as a status instead: an exception would
-- roll back the transaction, and with it the logged failure.

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------------
-- Profiles
-- ---------------------------------------------------------------------------

-- One first name per account, shown in every group of the account.
create table PROFILE (
  PRF_USER_ID uuid primary key references auth.users (id) on delete cascade,
  PRF_FIRST_NAME text not null check (
    char_length(PRF_FIRST_NAME) between 1 and 40 and PRF_FIRST_NAME = btrim(PRF_FIRST_NAME)
  ),
  PRF_CREATED_AT timestamptz not null default now(),
  PRF_UPDATED_AT timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Invitation codes
-- ---------------------------------------------------------------------------

-- Kept in clear: the Group tab shows the active code again so that members can
-- share it. Row level security restricts it to the members of the group.
-- A code is never reused, even once revoked or expired.
create table INVITATION_CODE (
  ICD_ID uuid primary key default gen_random_uuid(),
  ICD_GROUP_ID uuid not null references CARPOOL_GROUP (CPG_ID) on delete restrict,
  -- Stored without the dash shown to users (K7QM-4XRP is stored K7QM4XRP).
  ICD_CODE text not null unique check (ICD_CODE ~ '^[2-9A-HJKMNP-Z]{8}$'),
  ICD_CREATED_BY uuid not null,
  ICD_CREATED_AT timestamptz not null default now(),
  ICD_EXPIRES_AT timestamptz not null,
  -- Set when the admin regenerates the code: the code stops working at once.
  ICD_REVOKED_AT timestamptz,
  check (ICD_EXPIRES_AT > ICD_CREATED_AT and ICD_EXPIRES_AT <= ICD_CREATED_AT + interval '30 days'),
  check (ICD_REVOKED_AT is null or ICD_REVOKED_AT >= ICD_CREATED_AT),
  foreign key (ICD_CREATED_BY, ICD_GROUP_ID) references MEMBER (MBR_ID, MBR_GROUP_ID)
);

-- One active code per group: an expired one stays active until it is regenerated.
create unique index INVITATION_CODE_ACTIVE_UNIQUE
  on INVITATION_CODE (ICD_GROUP_ID)
  where ICD_REVOKED_AT is null;

-- ---------------------------------------------------------------------------
-- Attempts log, outside the API
-- ---------------------------------------------------------------------------

-- Failures of preview_group and join_group, and successful joins. The code tried
-- is not kept: it is of no use, and a typo of a real code would almost reveal it.
create table private.JOIN_ATTEMPT (
  JAT_ID bigint generated always as identity primary key,
  JAT_USER_ID uuid not null references auth.users (id) on delete cascade,
  -- Random identifier created by the app at install time. A client can forge it:
  -- the per-account limit is the real barrier, the per-device one slows down an
  -- attacker who rotates accounts on one phone.
  JAT_DEVICE_ID uuid not null,
  JAT_SUCCEEDED boolean not null,
  JAT_CREATED_AT timestamptz not null default now()
);

create index JOIN_ATTEMPT_USER_INDEX on private.JOIN_ATTEMPT (JAT_USER_ID, JAT_CREATED_AT desc);
create index JOIN_ATTEMPT_DEVICE_INDEX on private.JOIN_ATTEMPT (JAT_DEVICE_ID, JAT_CREATED_AT desc);

alter table private.JOIN_ATTEMPT enable row level security;
revoke all on private.JOIN_ATTEMPT from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Private helpers
-- ---------------------------------------------------------------------------

-- 8 symbols out of 31 (no 0, O, 1, I nor L): about 852 billion codes.
create function private.generate_invitation_code() returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  c_alphabet constant text := '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
  v_bytes bytea;
  v_byte integer;
  v_code text := '';
begin
  while char_length(v_code) < 8 loop
    v_bytes := extensions.gen_random_bytes(16);

    for i in 0..15 loop
      v_byte := get_byte(v_bytes, i);
      -- 248 = 8 * 31: keeping the bytes above it would favour the first symbols.
      if v_byte < 248 and char_length(v_code) < 8 then
        v_code := v_code || substr(c_alphabet, v_byte % 31 + 1, 1);
      end if;
    end loop;
  end loop;

  return v_code;
end;
$$;

-- Revokes the active code of the group, if any, and issues a new one.
-- The caller has locked the group row.
create function private.issue_invitation_code(
  p_group_id uuid,
  p_member_id uuid,
  p_expires_in_days integer
) returns table (invitation_code text, expires_at timestamptz)
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_code text;
  v_expires_at timestamptz := now() + make_interval(days => p_expires_in_days);
begin
  if p_expires_in_days is null or p_expires_in_days not between 1 and 30 then
    raise exception 'INVALID_EXPIRY'
      using detail = 'an invitation code expires after 1 to 30 days';
  end if;

  update public.invitation_code c
    set icd_revoked_at = now()
    where c.icd_group_id = p_group_id and c.icd_revoked_at is null;

  -- A collision is very unlikely: draw again until the code is new.
  loop
    insert into public.invitation_code (icd_group_id, icd_code, icd_created_by, icd_expires_at)
      values (p_group_id, private.generate_invitation_code(), p_member_id, v_expires_at)
      on conflict (icd_code) do nothing
      returning icd_code into v_code;

    exit when v_code is not null;
  end loop;

  return query select v_code, v_expires_at;
end;
$$;

-- Seconds to wait before the next code attempt, for one account or one device.
-- The first 5 failures are free; from the 5th, each failure doubles the wait
-- (1 min, 2, 4… up to 24 h). The count restarts after a successful join, or when
-- 24 hours went by without a failure.
create function private.attempt_wait_seconds(p_key uuid, p_is_device boolean) returns integer
language plpgsql
stable
set search_path = ''
as $$
declare
  v_attempt record;
  v_failures integer := 0;
  v_previous_at timestamptz := now();
  v_last_failure_at timestamptz;
  v_wait interval;
begin
  -- Beyond 17 failures the wait is capped: older rows cannot change it.
  for v_attempt in
    select a.jat_succeeded, a.jat_created_at
    from private.join_attempt a
    where (p_is_device and a.jat_device_id = p_key)
      or (not p_is_device and a.jat_user_id = p_key)
    order by a.jat_created_at desc, a.jat_id desc
    limit 20
  loop
    exit when v_attempt.jat_succeeded
      or v_previous_at - v_attempt.jat_created_at >= interval '24 hours';

    v_failures := v_failures + 1;
    v_last_failure_at := coalesce(v_last_failure_at, v_attempt.jat_created_at);
    v_previous_at := v_attempt.jat_created_at;
  end loop;

  if v_failures < 5 then
    return 0;
  end if;

  v_wait := least(make_interval(mins => power(2, v_failures - 5)::integer), interval '24 hours');

  return greatest(0, ceil(extract(epoch from (v_last_failure_at + v_wait - now()))))::integer;
end;
$$;

-- Checks a code typed by the caller, under the attempt limits.
-- Returns OK with the group, INVALID_CODE (unknown, expired and revoked codes
-- alike, so that a guess learns nothing) or TOO_MANY_ATTEMPTS with the wait.
create function private.check_invitation_code(
  p_code text,
  p_device_id uuid,
  out o_status text,
  out o_group_id uuid,
  out o_retry_after_seconds integer
)
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_code text := upper(regexp_replace(coalesce(p_code, ''), '[[:space:]-]', '', 'g'));
begin
  if v_user_id is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;

  if p_device_id is null then
    raise exception 'INVALID_DEVICE';
  end if;

  -- Concurrent calls of one account or one device would all see the same count
  -- of failures: they run one after the other. Account locks are always taken
  -- before device locks, so two calls cannot wait for each other.
  perform pg_advisory_xact_lock(1, hashtext(v_user_id::text));
  perform pg_advisory_xact_lock(2, hashtext(p_device_id::text));

  o_retry_after_seconds := greatest(
    private.attempt_wait_seconds(v_user_id, false),
    private.attempt_wait_seconds(p_device_id, true)
  );

  if o_retry_after_seconds > 0 then
    o_status := 'TOO_MANY_ATTEMPTS';

    return;
  end if;

  select c.icd_group_id into o_group_id
    from public.invitation_code c
    where c.icd_code = v_code
      and c.icd_revoked_at is null
      and c.icd_expires_at > now();

  if o_group_id is null then
    insert into private.join_attempt (jat_user_id, jat_device_id, jat_succeeded)
      values (v_user_id, p_device_id, false);
    o_status := 'INVALID_CODE';

    return;
  end if;

  o_status := 'OK';
end;
$$;

-- Profiles a member may read: their own, and those of the people who belong or
-- belonged to a group the member currently belongs to (the ledger keeps the
-- entries of former members, and the app names them).
create function private.is_visible_profile(p_user_id uuid) returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_user_id = (select auth.uid())
    or exists (
      select 1
      from public.member mine
      join public.member theirs on theirs.mbr_group_id = mine.mbr_group_id
      where mine.mbr_user_id = (select auth.uid())
        and mine.mbr_left_at is null
        and theirs.mbr_user_id = p_user_id
    );
$$;

revoke all on function
  private.generate_invitation_code(),
  private.issue_invitation_code(uuid, uuid, integer),
  private.attempt_wait_seconds(uuid, boolean),
  private.check_invitation_code(text, uuid),
  private.is_visible_profile(uuid)
  from public, anon, authenticated;
grant execute on function private.is_visible_profile(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Functions called by the app
-- ---------------------------------------------------------------------------

create function public.set_profile(p_first_name text) returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_first_name text := btrim(coalesce(p_first_name, ''));
begin
  if v_user_id is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;

  if char_length(v_first_name) not between 1 and 40 then
    raise exception 'INVALID_FIRST_NAME'
      using detail = 'a first name has 1 to 40 characters';
  end if;

  insert into public.profile (prf_user_id, prf_first_name)
    values (v_user_id, v_first_name)
    on conflict (prf_user_id) do update
      set prf_first_name = excluded.prf_first_name, prf_updated_at = now();
end;
$$;

-- The creator becomes the admin of the group and gets its first invitation code.
create function public.create_group(p_name text, p_expires_in_days integer default 7)
returns table (group_id uuid, invitation_code text, expires_at timestamptz)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_name text := btrim(coalesce(p_name, ''));
  v_group_id uuid;
  v_member_id uuid;
begin
  if v_user_id is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;

  if not exists (select 1 from public.profile p where p.prf_user_id = v_user_id) then
    raise exception 'PROFILE_REQUIRED';
  end if;

  if char_length(v_name) not between 1 and 80 then
    raise exception 'INVALID_GROUP_NAME'
      using detail = 'a group name has 1 to 80 characters';
  end if;

  -- Anti-abuse cap: an account administers at most 5 groups at a time.
  perform pg_advisory_xact_lock(3, hashtext(v_user_id::text));

  if (
    select count(*) from public.member m
    where m.mbr_user_id = v_user_id and m.mbr_role = 'ADMIN' and m.mbr_left_at is null
  ) >= 5 then
    raise exception 'GROUP_LIMIT_REACHED'
      using detail = 'an account administers at most 5 groups';
  end if;

  insert into public.carpool_group (cpg_name) values (v_name) returning cpg_id into v_group_id;
  insert into public.member (mbr_group_id, mbr_user_id, mbr_role)
    values (v_group_id, v_user_id, 'ADMIN')
    returning mbr_id into v_member_id;

  return query
    select v_group_id, i.invitation_code, i.expires_at
    from private.issue_invitation_code(v_group_id, v_member_id, p_expires_in_days) i;
end;
$$;

-- What a valid code shows before joining. Counts a wrong code as a failure.
create function public.preview_group(p_code text, p_device_id uuid)
returns table (
  status text,
  group_name text,
  member_count integer,
  first_names text[],
  retry_after_seconds integer
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_check record;
begin
  select * into v_check from private.check_invitation_code(p_code, p_device_id);

  if v_check.o_status <> 'OK' then
    return query select v_check.o_status, null::text, null::integer, null::text[], v_check.o_retry_after_seconds;

    return;
  end if;

  return query
    select
      'OK'::text,
      g.cpg_name,
      (
        select count(*)::integer from public.member m
        where m.mbr_group_id = g.cpg_id and m.mbr_left_at is null
      ),
      (
        select coalesce(array_agg(f.prf_first_name order by f.mbr_joined_at, f.mbr_id), '{}')
        from (
          select p.prf_first_name, m.mbr_joined_at, m.mbr_id
          from public.member m
          join public.profile p on p.prf_user_id = m.mbr_user_id
          where m.mbr_group_id = g.cpg_id and m.mbr_left_at is null
          order by m.mbr_joined_at, m.mbr_id
          limit 3
        ) f
      ),
      0
    from public.carpool_group g
    where g.cpg_id = v_check.o_group_id;
end;
$$;

-- Joins the group of a valid code. Counts a wrong code as a failure, and a
-- successful join restarts the count.
create function public.join_group(p_code text, p_device_id uuid)
returns table (status text, group_id uuid, retry_after_seconds integer)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_check record;
begin
  if v_user_id is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;

  if not exists (select 1 from public.profile p where p.prf_user_id = v_user_id) then
    raise exception 'PROFILE_REQUIRED';
  end if;

  select * into v_check from private.check_invitation_code(p_code, p_device_id);

  if v_check.o_status <> 'OK' then
    return query select v_check.o_status, null::uuid, v_check.o_retry_after_seconds;

    return;
  end if;

  -- Serialises joins of one group, so that the cap below holds.
  perform 1 from public.carpool_group g where g.cpg_id = v_check.o_group_id for update;

  if exists (
    select 1 from public.member m
    where m.mbr_group_id = v_check.o_group_id
      and m.mbr_user_id = v_user_id
      and m.mbr_left_at is null
  ) then
    raise exception 'ALREADY_MEMBER';
  end if;

  if (
    select count(*) from public.member m
    where m.mbr_group_id = v_check.o_group_id and m.mbr_left_at is null
  ) >= 50 then
    raise exception 'GROUP_FULL'
      using detail = 'a group has at most 50 members';
  end if;

  -- A former member comes back as a new stay: the previous one stays in the history.
  insert into public.member (mbr_group_id, mbr_user_id, mbr_role)
    values (v_check.o_group_id, v_user_id, 'MEMBER');
  insert into private.join_attempt (jat_user_id, jat_device_id, jat_succeeded)
    values (v_user_id, p_device_id, true);

  return query select 'OK'::text, v_check.o_group_id, 0;
end;
$$;

-- Replaces the code of the group: the previous one stops working at once.
create function public.regenerate_invitation_code(p_group_id uuid, p_expires_in_days integer default 7)
returns table (invitation_code text, expires_at timestamptz)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_member_id uuid;
begin
  select m.mbr_id into v_member_id
    from public.member m
    where m.mbr_group_id = p_group_id
      and m.mbr_user_id = (select auth.uid())
      and m.mbr_role = 'ADMIN'
      and m.mbr_left_at is null;

  if v_member_id is null then
    raise exception 'NOT_ADMIN';
  end if;

  -- Two regenerations of one group run one after the other.
  perform 1 from public.carpool_group g where g.cpg_id = p_group_id for update;

  return query
    select i.invitation_code, i.expires_at
    from private.issue_invitation_code(p_group_id, v_member_id, p_expires_in_days) i;
end;
$$;

-- Supabase grants execute on new public functions to anon: only signed-in users call them.
revoke all on function
  public.set_profile(text),
  public.create_group(text, integer),
  public.preview_group(text, uuid),
  public.join_group(text, uuid),
  public.regenerate_invitation_code(uuid, integer)
  from public, anon;
grant execute on function
  public.set_profile(text),
  public.create_group(text, integer),
  public.preview_group(text, uuid),
  public.join_group(text, uuid),
  public.regenerate_invitation_code(uuid, integer)
  to authenticated;

-- ---------------------------------------------------------------------------
-- Row level security and privileges: the app only reads
-- ---------------------------------------------------------------------------

alter table PROFILE enable row level security;
alter table INVITATION_CODE enable row level security;

create policy PROFILE_SELECT_VISIBLE on PROFILE
  for select to authenticated
  using (private.is_visible_profile(prf_user_id));
create policy INVITATION_CODE_SELECT_MEMBER on INVITATION_CODE
  for select to authenticated
  using (private.is_active_member(icd_group_id));

revoke all on PROFILE, INVITATION_CODE from anon, authenticated;
grant select on PROFILE, INVITATION_CODE to authenticated;
