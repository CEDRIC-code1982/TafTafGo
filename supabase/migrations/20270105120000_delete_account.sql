-- Deleting an account.
--
-- Nothing holds an account back, unlike a departure: the person warned of what they
-- leave behind goes at once. Their trips to come are cancelled or lose a passenger,
-- their past trips nobody validated are cancelled, and a group never stays without an
-- admin. The e-mail address, the first name, the typical week, the planned days and the
-- invitation attempts are erased. Trips, amounts and transfers stay, tied to a member
-- without a name, as long as someone who belongs or belonged to the group has an
-- account: the balances of the others rest on them. Once nobody does, the whole group
-- is erased.
--
-- All of it is one transaction: an account is deleted entirely, or not at all.
--
-- Locks, always taken in this order: the account, the trips, the groups, then the
-- members, who are the stays of the person and whoever takes over their groups. Members
-- are taken together, by id, as a validation does. Joining a group holds the account until
-- its own transaction ends, so the groups read after the first lock are all of them. A
-- trip offered or joined at the same moment from another device is caught by the
-- statements that follow the last lock. Two requests of one account may still cross each
-- other: Postgres then refuses one of them, which leaves nothing half done and can be sent
-- again.

-- ---------------------------------------------------------------------------
-- What the server must be allowed to do
-- ---------------------------------------------------------------------------

-- The functions below run as the role that creates them. Checked here, so that a role
-- which cannot delete an account fails the deployment and not the person who asks.
do $$
begin
  if not has_schema_privilege('auth', 'usage')
    or not has_table_privilege('auth.users', 'select')
    or not has_table_privilege('auth.users', 'update')
    or not has_table_privilege('auth.users', 'delete')
    or row_security_active('auth.users') then
    raise exception 'ACCOUNT_DELETION_UNAVAILABLE'
      using detail = format('%s cannot delete a row of auth.users', current_user);
  end if;

  if to_regclass('auth.audit_log_entries') is not null and (
    not has_table_privilege('auth.audit_log_entries', 'select')
    or not has_table_privilege('auth.audit_log_entries', 'delete')
    or row_security_active('auth.audit_log_entries')
  ) then
    raise exception 'ACCOUNT_DELETION_UNAVAILABLE'
      using detail = format('%s cannot delete a row of auth.audit_log_entries', current_user);
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- The one exception to the append-only tables
-- ---------------------------------------------------------------------------

-- Whether nobody who belongs or belonged to the group has an account any more.
-- Security definer: a role that sees only some of the members must not conclude that
-- there are none.
create function private.is_group_abandoned(p_group_id uuid) returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select not exists (
    select 1 from public.member m
    where m.mbr_group_id = p_group_id and m.mbr_user_id is not null
  );
$$;

-- Same refusal as private.reject_change, except for the rows of an abandoned group,
-- which can be deleted. The exception rests on the data, not on a setting a session
-- could turn on. The argument is the column that holds the group.
create function private.reject_change_unless_abandoned() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' and private.is_group_abandoned((to_jsonb(old) ->> tg_argv[0])::uuid) then
    return old;
  end if;

  raise exception 'APPEND_ONLY'
    using detail = format('%s on %s is refused: append a new row instead', tg_op, tg_table_name);
end;
$$;

create or replace trigger LEDGER_ENTRY_APPEND_ONLY
  before update or delete on LEDGER_ENTRY
  for each row execute function private.reject_change_unless_abandoned('lge_group_id');
create or replace trigger MONTH_CLOSING_APPEND_ONLY
  before update or delete on MONTH_CLOSING
  for each row execute function private.reject_change_unless_abandoned('mcl_group_id');
create or replace trigger TRANSFER_NO_DELETE
  before delete on TRANSFER
  for each row execute function private.reject_change_unless_abandoned('trf_group_id');

-- ---------------------------------------------------------------------------
-- What an account leaves behind
-- ---------------------------------------------------------------------------

-- The trips a deletion settles, over all the stays of the person: those to come, and
-- those they drove that can still be validated, by the same rule as a departure. A past
-- trip they rode in is not theirs to settle: they stay counted aboard.
create function private.list_trips_to_release(p_user_id uuid)
returns table (trip_id uuid, group_id uuid, is_driver boolean, is_upcoming boolean)
language sql
stable
set search_path = ''
as $$
  select o.trp_id, o.trp_group_id, o.is_driver, o.is_upcoming
    from (
      select
        t.trp_id,
        t.trp_group_id,
        t.trp_date,
        private.month_of(t) as trip_month,
        not private.has_left(t) as is_upcoming,
        exists (
          select 1 from public.member d
          where d.mbr_id = t.trp_driver_id and d.mbr_user_id = p_user_id
        ) as is_driver,
        exists (
          select 1 from public.trip_member tm where tm.tmb_trip_id = t.trp_id
        ) as has_passengers
      from public.trip t
      where t.trp_cancelled_at is null
        and t.trp_validated_at is null
        and (
          t.trp_driver_id in (
            select m.mbr_id from public.member m where m.mbr_user_id = p_user_id
          )
          or t.trp_id in (
            select tm.tmb_trip_id
              from public.trip_member tm
              join public.member m on m.mbr_id = tm.tmb_member_id
              where m.mbr_user_id = p_user_id
          )
        )
    ) o
    join public.carpool_group g on g.cpg_id = o.trp_group_id
    where o.is_upcoming
      or (
        o.is_driver
        and o.has_passengers
        and (
          private.is_late_validation_open(o.trp_date, g.cpg_time_zone)
          or not exists (
            select 1 from public.month_closing c
            where c.mcl_group_id = o.trp_group_id and c.mcl_month = o.trip_month
          )
        )
      );
$$;

-- Who runs the group once the person is gone: the current member who has been there the
-- longest. Null when they do not run it, when another admin does, or when nobody is left.
create function private.find_successor(p_group_id uuid, p_user_id uuid) returns uuid
language sql
stable
set search_path = ''
as $$
  select m.mbr_id
    from public.member m
    where m.mbr_group_id = p_group_id
      and m.mbr_user_id <> p_user_id
      and m.mbr_left_at is null
      and exists (
        select 1 from public.member a
        where a.mbr_group_id = p_group_id
          and a.mbr_user_id = p_user_id
          and a.mbr_role = 'ADMIN'
          and a.mbr_left_at is null
      )
      and not exists (
        select 1 from public.member a
        where a.mbr_group_id = p_group_id
          and a.mbr_user_id <> p_user_id
          and a.mbr_role = 'ADMIN'
          and a.mbr_left_at is null
      )
    order by m.mbr_joined_at, m.mbr_id
    limit 1;
$$;

-- What the person is told before they delete their account, group by group: the groups
-- they belong to, and any other they still leave something in. owed_cents is what they
-- have not declared paid yet, due_cents what they have not confirmed. The balance of the
-- open months becomes a transfer at the next closing, whether they are there or not.
create function public.preview_account_deletion()
returns table (
  group_id uuid,
  group_name text,
  upcoming_trip_count integer,
  freed_seat_count integer,
  past_trip_count integer,
  open_balance_cents integer,
  owed_cents integer,
  due_cents integer,
  successor_id uuid,
  successor_first_name text,
  is_group_erased boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;

  return query
    with stay as (
      select m.mbr_id, m.mbr_group_id, m.mbr_left_at
        from public.member m
        where m.mbr_user_id = v_user_id
    ),
    released as (
      select
        r.group_id,
        count(*) filter (where r.is_driver and r.is_upcoming)::integer as upcoming_trips,
        count(*) filter (where not r.is_driver and r.is_upcoming)::integer as freed_seats,
        count(*) filter (where r.is_driver and not r.is_upcoming)::integer as past_trips
      from private.list_trips_to_release(v_user_id) r
      group by r.group_id
    ),
    summary as (
      select
        g.cpg_id,
        g.cpg_name,
        exists (
          select 1 from stay s where s.mbr_group_id = g.cpg_id and s.mbr_left_at is null
        ) as is_member,
        coalesce(r.upcoming_trips, 0) as upcoming_trips,
        coalesce(r.freed_seats, 0) as freed_seats,
        coalesce(r.past_trips, 0) as past_trips,
        (
          select coalesce(sum(b.mms_net_cents), 0)::integer
            from public.member_month_share b
            join private.list_open_months(g.cpg_id, now()) o on o.month = b.mms_month
            where b.mms_group_id = g.cpg_id
              and b.mms_member_id in (select s.mbr_id from stay s)
        ) as open_balance,
        (
          select coalesce(sum(t.trf_amount_cents), 0)::integer
            from public.transfer t
            where t.trf_debtor_id in (select s.mbr_id from stay s)
              and t.trf_group_id = g.cpg_id
              and t.trf_declared_at is null
              and t.trf_confirmed_at is null
        ) as owed,
        (
          select coalesce(sum(t.trf_amount_cents), 0)::integer
            from public.transfer t
            where t.trf_creditor_id in (select s.mbr_id from stay s)
              and t.trf_group_id = g.cpg_id
              and t.trf_confirmed_at is null
        ) as due,
        private.find_successor(g.cpg_id, v_user_id) as successor,
        not exists (
          select 1 from public.member m
          where m.mbr_group_id = g.cpg_id and m.mbr_user_id <> v_user_id
        ) as is_erased
      from public.carpool_group g
      left join released r on r.group_id = g.cpg_id
      where g.cpg_id in (select s.mbr_group_id from stay s)
    )
    select
      y.cpg_id,
      y.cpg_name,
      y.upcoming_trips,
      y.freed_seats,
      y.past_trips,
      y.open_balance,
      y.owed,
      y.due,
      y.successor,
      p.prf_first_name,
      y.is_erased
    from summary y
    left join public.member m on m.mbr_id = y.successor
    left join public.profile p on p.prf_user_id = m.mbr_user_id
    where y.is_member
      or y.is_erased
      or y.upcoming_trips + y.freed_seats + y.past_trips > 0
      or y.open_balance <> 0
      or y.owed + y.due > 0
    order by y.cpg_name, y.cpg_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- The deletion
-- ---------------------------------------------------------------------------

-- Erases a group nobody has an account in any more, children first. Its organization,
-- shared with other groups, stays.
create function private.erase_group(p_group_id uuid) returns void
language plpgsql
volatile
set search_path = ''
as $$
begin
  -- Waits for whoever is writing a row of the group, a monthly closing for one.
  perform 1 from public.carpool_group g where g.cpg_id = p_group_id for update;

  if not private.is_group_abandoned(p_group_id) then
    raise exception 'GROUP_NOT_ABANDONED'
      using detail = 'someone who belongs or belonged to the group has an account';
  end if;

  delete from public.ledger_entry e where e.lge_group_id = p_group_id;
  delete from public.transfer t where t.trf_group_id = p_group_id;
  delete from public.month_closing c where c.mcl_group_id = p_group_id;
  delete from public.trip_member tm where tm.tmb_group_id = p_group_id;
  delete from public.trip t where t.trp_group_id = p_group_id;
  delete from public.invitation_code i where i.icd_group_id = p_group_id;
  delete from public.member m where m.mbr_group_id = p_group_id;
  delete from public.carpool_group g where g.cpg_id = p_group_id;
end;
$$;

-- Deletes the account of someone and settles what they leave. Also the only way to
-- delete one by hand, from the SQL editor: a row removed straight from auth.users would
-- leave trips without a driver and groups without an admin. An account already gone is
-- not an error, so that a request sent twice ends well.
create function private.delete_account(p_user_id uuid) returns void
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_group_ids uuid[];
  v_group_id uuid;
begin
  perform 1 from auth.users u where u.id = p_user_id for update;

  if not found then
    return;
  end if;

  perform 1
    from public.trip t
    where t.trp_id in (select r.trip_id from private.list_trips_to_release(p_user_id) r)
    order by t.trp_id
    for update;

  -- Finished stays count too: their group may be erased. Sorted, so that groups are erased
  -- in the order the monthly closing goes through them.
  v_group_ids := array(
    select distinct m.mbr_group_id
      from public.member m
      where m.mbr_user_id = p_user_id
      order by m.mbr_group_id
  );

  perform 1
    from public.carpool_group g
    where g.cpg_id = any (v_group_ids)
    order by g.cpg_id
    for no key update;

  perform 1
    from public.member m
    where m.mbr_user_id = p_user_id
      or m.mbr_id in (
        select private.find_successor(g.group_id, p_user_id)
          from unnest(v_group_ids) as g (group_id)
      )
    order by m.mbr_id
    for no key update of m;

  update public.trip t
    set trp_cancelled_at = now()
    where t.trp_id in (
      select r.trip_id from private.list_trips_to_release(p_user_id) r where r.is_driver
    );

  delete from public.trip_member tm
    where tm.tmb_trip_id in (
        select r.trip_id from private.list_trips_to_release(p_user_id) r where r.is_upcoming
      )
      and tm.tmb_member_id in (
        select m.mbr_id from public.member m where m.mbr_user_id = p_user_id
      );

  update public.member m
    set mbr_role = 'ADMIN'
    where m.mbr_id in (
      select private.find_successor(g.group_id, p_user_id)
        from unnest(v_group_ids) as g (group_id)
    );

  update public.member m
    set mbr_left_at = clock_timestamp()
    where m.mbr_user_id = p_user_id and m.mbr_left_at is null;

  -- Nobody joins a group that has no current member left.
  update public.invitation_code i
    set icd_revoked_at = clock_timestamp()
    where i.icd_group_id = any (v_group_ids)
      and i.icd_revoked_at is null
      and not exists (
        select 1 from public.member m
        where m.mbr_group_id = i.icd_group_id
          and m.mbr_user_id is not null
          and m.mbr_left_at is null
      );

  -- The sign-in log keeps e-mail addresses, and nothing ties it to the account.
  if to_regclass('auth.audit_log_entries') is not null then
    delete from auth.audit_log_entries a
      where a.payload ->> 'actor_id' = p_user_id::text
        or a.payload -> 'traits' ->> 'user_id' = p_user_id::text;
  end if;

  -- Takes the profile, the typical week, the planned days, the attempts and the sessions
  -- along, and leaves the stays without a user.
  delete from auth.users u where u.id = p_user_id;

  if not found then
    raise exception 'ACCOUNT_NOT_DELETED'
      using detail = 'the account is still there: nothing was changed';
  end if;

  foreach v_group_id in array v_group_ids loop
    if private.is_group_abandoned(v_group_id) then
      perform private.erase_group(v_group_id);
    end if;
  end loop;
end;
$$;

-- The caller deletes their own account, and only theirs.
create function public.delete_my_account() returns void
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

  perform private.delete_account(v_user_id);
end;
$$;

-- ---------------------------------------------------------------------------
-- A session that outlives its account
-- ---------------------------------------------------------------------------

-- Same function as in 20261218130000_group_security.sql, but the account must still
-- exist. The session of a deleted account stays valid until it expires, and a failed
-- attempt could no longer be counted: codes could be guessed without a limit. Same
-- signature: the grants stay.
create or replace function private.check_invitation_code(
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
  if v_user_id is null or not exists (select 1 from auth.users u where u.id = v_user_id) then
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

-- ---------------------------------------------------------------------------
-- What runs at the same moment as a deletion
-- ---------------------------------------------------------------------------

-- Same function as in 20261218130000_group_security.sql, but the code is read again once
-- the group is held: the last member may have deleted their account in between, which
-- revokes the code or erases the group. Without it, someone could enter a group that no
-- longer has an admin. Same signature: the grants stay.
create or replace function public.join_group(p_code text, p_device_id uuid)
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

  select * into v_check from private.check_invitation_code(p_code, p_device_id);

  if v_check.o_status <> 'OK' then
    return query select v_check.o_status, null::uuid, v_check.o_retry_after_seconds;

    return;
  end if;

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

-- Same function as in 20261218130000_group_security.sql, but the group is held before the
-- admin is checked: an admin whose account has just been deleted from another device must
-- not leave a working code behind. Same signature: the grants stay.
create or replace function public.regenerate_invitation_code(
  p_group_id uuid,
  p_expires_in_days integer default 7
)
returns table (invitation_code text, expires_at timestamptz)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_member_id uuid;
begin
  -- Two regenerations of one group run one after the other. Only a current member takes the
  -- lock: someone from outside must not be able to hold a group they know the id of.
  perform 1
    from public.carpool_group g
    where g.cpg_id = p_group_id
      and exists (
        select 1 from public.member m
        where m.mbr_group_id = g.cpg_id
          and m.mbr_user_id = (select auth.uid())
          and m.mbr_left_at is null
      )
    for update of g;

  select m.mbr_id into v_member_id
    from public.member m
    where m.mbr_group_id = p_group_id
      and m.mbr_user_id = (select auth.uid())
      and m.mbr_role = 'ADMIN'
      and m.mbr_left_at is null;

  if v_member_id is null then
    raise exception 'NOT_ADMIN';
  end if;

  return query
    select i.invitation_code, i.expires_at
    from private.issue_invitation_code(p_group_id, v_member_id, p_expires_in_days) i;
end;
$$;

-- Same function as in 20270102120000_month_closing.sql, but a group erased since the job
-- listed it is passed over: its closing would otherwise fail, and with it the closings of
-- every other group.
create or replace function private.close_month(p_group_id uuid, p_month date) returns void
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_member_ids uuid[];
  v_net_cents integer[];
begin
  perform private.lock_month(p_group_id, p_month, true);
  perform 1 from public.carpool_group g where g.cpg_id = p_group_id for key share;

  if not found then
    return;
  end if;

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

-- ---------------------------------------------------------------------------
-- Privileges
-- ---------------------------------------------------------------------------

-- Supabase grants execute on every new function: the app does not call these ones.
revoke all on function
  private.is_group_abandoned(uuid),
  private.reject_change_unless_abandoned(),
  private.list_trips_to_release(uuid),
  private.find_successor(uuid, uuid),
  private.erase_group(uuid),
  private.delete_account(uuid)
  from public, anon, authenticated;

-- Supabase grants execute on new public functions to anon: only signed-in users call them.
revoke all on function
  public.preview_account_deletion(),
  public.delete_my_account()
  from public, anon;
grant execute on function
  public.preview_account_deletion(),
  public.delete_my_account()
  to authenticated;
