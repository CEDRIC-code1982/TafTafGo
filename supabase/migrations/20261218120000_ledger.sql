-- Groups, members, the append-only ledger of amounts and the lock of closed months.
--
-- Rules enforced here, in the database, whatever the client:
-- - a ledger entry is never updated nor deleted: a correction is a reversing entry;
-- - balances are always computed from the ledger (views), never stored;
-- - no entry can be booked in a closed month: a late correction is an adjustment
--   booked in the current month, which names the closed month and gives a reason;
-- - a member reads only the rows of the groups they currently belong to;
-- - the app writes nothing directly: amounts are written by server functions.
--
-- SQL names are written in CONSTANT_CASE without quotes: Postgres stores them in
-- lower case, which is how the API and the tests refer to them.

-- Helpers used by policies and triggers live outside the API schemas.
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

-- ---------------------------------------------------------------------------
-- Groups and members
-- ---------------------------------------------------------------------------

-- "GROUP" is a reserved word, hence CARPOOL_GROUP.
create table CARPOOL_GROUP (
  CPG_ID uuid primary key default gen_random_uuid(),
  CPG_NAME text not null check (char_length(btrim(CPG_NAME)) between 1 and 80),
  -- A trip belongs to a local day, and a month closes at local midnight.
  CPG_TIME_ZONE text not null default 'Europe/Paris',
  CPG_CREATED_AT timestamptz not null default now()
);

-- One row per (group, user) stay. The ledger points to the member, not to the
-- user: entries survive a departure or an account deletion (user set to NULL),
-- and the app shows "former member" for them.
create table MEMBER (
  MBR_ID uuid primary key default gen_random_uuid(),
  MBR_GROUP_ID uuid not null references CARPOOL_GROUP (CPG_ID) on delete restrict,
  MBR_USER_ID uuid references auth.users (id) on delete set null,
  MBR_ROLE text not null default 'MEMBER' check (MBR_ROLE in ('ADMIN', 'MEMBER')),
  MBR_JOINED_AT timestamptz not null default now(),
  MBR_LEFT_AT timestamptz,
  check (MBR_LEFT_AT is null or MBR_LEFT_AT >= MBR_JOINED_AT),
  -- Target of the composite foreign keys that keep ledger members in the entry's group.
  unique (MBR_ID, MBR_GROUP_ID)
);

-- A user belongs to a group at most once at a time.
create unique index MEMBER_ACTIVE_USER_UNIQUE
  on MEMBER (MBR_GROUP_ID, MBR_USER_ID)
  where MBR_LEFT_AT is null;
create index MEMBER_USER_INDEX on MEMBER (MBR_USER_ID);

-- ---------------------------------------------------------------------------
-- Ledger
-- ---------------------------------------------------------------------------

-- Every entry moves LGE_AMOUNT_CENTS from the debtor's balance to the creditor's:
-- the debtor's net balance goes down, the creditor's goes up.
-- - TRIP_SHARE: debtor = passenger, creditor = driver (share from splitTripCost);
-- - PAYMENT: a confirmed payment from P to Q is booked debtor = Q, creditor = P,
--   which cancels what P owed Q (a declared payment is not booked: it belongs to
--   the transfer lifecycle and moves no balance until it is confirmed);
-- - REVERSAL: the exact inverse of an entry of the same open month;
-- - ADJUSTMENT: a correction of a closed month, booked in the current month.
create table LEDGER_ENTRY (
  LGE_ID uuid primary key default gen_random_uuid(),
  LGE_GROUP_ID uuid not null references CARPOOL_GROUP (CPG_ID) on delete restrict,
  LGE_DEBTOR_ID uuid not null,
  LGE_CREDITOR_ID uuid not null,
  LGE_AMOUNT_CENTS integer not null check (LGE_AMOUNT_CENTS > 0),
  LGE_KIND text not null check (LGE_KIND in ('TRIP_SHARE', 'PAYMENT', 'REVERSAL', 'ADJUSTMENT')),
  -- Trip of a TRIP_SHARE, transfer of a PAYMENT. The foreign keys come with those tables.
  LGE_ORIGIN_ID uuid,
  LGE_REVERSED_ID uuid,
  -- NULL when the server writes on its own (monthly closing).
  LGE_AUTHOR_ID uuid,
  -- First day of the month the entry counts in.
  LGE_MONTH date not null check (extract(day from LGE_MONTH) = 1),
  -- ADJUSTMENT only: first day of the closed month it corrects.
  LGE_CONCERNED_MONTH date check (extract(day from LGE_CONCERNED_MONTH) = 1),
  LGE_REASON text,
  LGE_CREATED_AT timestamptz not null default now(),
  check (LGE_DEBTOR_ID <> LGE_CREDITOR_ID),
  check (LGE_KIND not in ('TRIP_SHARE', 'PAYMENT') or LGE_ORIGIN_ID is not null),
  check ((LGE_KIND = 'REVERSAL') = (LGE_REVERSED_ID is not null)),
  check ((LGE_KIND = 'ADJUSTMENT') = (LGE_CONCERNED_MONTH is not null)),
  check (LGE_KIND <> 'ADJUSTMENT' or char_length(btrim(coalesce(LGE_REASON, ''))) > 0),
  check (LGE_CONCERNED_MONTH is null or LGE_CONCERNED_MONTH < LGE_MONTH),
  unique (LGE_ID, LGE_GROUP_ID),
  -- Debtor, creditor, author and reversed entry all belong to the entry's group.
  foreign key (LGE_DEBTOR_ID, LGE_GROUP_ID) references MEMBER (MBR_ID, MBR_GROUP_ID),
  foreign key (LGE_CREDITOR_ID, LGE_GROUP_ID) references MEMBER (MBR_ID, MBR_GROUP_ID),
  foreign key (LGE_AUTHOR_ID, LGE_GROUP_ID) references MEMBER (MBR_ID, MBR_GROUP_ID),
  foreign key (LGE_REVERSED_ID, LGE_GROUP_ID) references LEDGER_ENTRY (LGE_ID, LGE_GROUP_ID)
);

-- An entry is reversed at most once.
create unique index LEDGER_ENTRY_REVERSED_UNIQUE on LEDGER_ENTRY (LGE_REVERSED_ID);
create index LEDGER_ENTRY_GROUP_MONTH_INDEX on LEDGER_ENTRY (LGE_GROUP_ID, LGE_MONTH);
create index LEDGER_ENTRY_DEBTOR_INDEX on LEDGER_ENTRY (LGE_DEBTOR_ID);
create index LEDGER_ENTRY_CREDITOR_INDEX on LEDGER_ENTRY (LGE_CREDITOR_ID);

-- ---------------------------------------------------------------------------
-- Closed months
-- ---------------------------------------------------------------------------

-- A row here locks the month for the group, for good: closings are append-only too.
create table MONTH_CLOSING (
  MCL_ID uuid primary key default gen_random_uuid(),
  MCL_GROUP_ID uuid not null references CARPOOL_GROUP (CPG_ID) on delete restrict,
  MCL_MONTH date not null check (extract(day from MCL_MONTH) = 1),
  MCL_CLOSED_AT timestamptz not null default now(),
  -- Makes the monthly closing idempotent.
  unique (MCL_GROUP_ID, MCL_MONTH)
);

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------

-- Error messages are stable codes the app maps to domain errors; details vary.
create function private.reject_change() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'APPEND_ONLY'
    using detail = format('%s on %s is refused: append a new row instead', tg_op, tg_table_name);
end;
$$;

create trigger LEDGER_ENTRY_APPEND_ONLY
  before update or delete on LEDGER_ENTRY
  for each row execute function private.reject_change();
create trigger LEDGER_ENTRY_NO_TRUNCATE
  before truncate on LEDGER_ENTRY
  for each statement execute function private.reject_change();
create trigger MONTH_CLOSING_APPEND_ONLY
  before update or delete on MONTH_CLOSING
  for each row execute function private.reject_change();
create trigger MONTH_CLOSING_NO_TRUNCATE
  before truncate on MONTH_CLOSING
  for each statement execute function private.reject_change();

-- Security definer: the checks must see every closing and entry of the group,
-- whatever the row level security of the role that inserts.
create function private.check_ledger_entry() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reversed public.ledger_entry%rowtype;
  v_current_month date;
begin
  if exists (
    select 1 from public.month_closing c
    where c.mcl_group_id = new.lge_group_id and c.mcl_month = new.lge_month
  ) then
    raise exception 'MONTH_CLOSED'
      using detail = format('month %s is closed for group %s', new.lge_month, new.lge_group_id);
  end if;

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

    if new.lge_month <> v_current_month
      or not exists (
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

create trigger LEDGER_ENTRY_CHECK
  before insert on LEDGER_ENTRY
  for each row execute function private.check_ledger_entry();

-- ---------------------------------------------------------------------------
-- Balances, always computed from the ledger
-- ---------------------------------------------------------------------------

-- security_invoker: the views apply the ledger's row level security to the reader.
create view MEMBER_MONTH_BALANCE with (security_invoker = true) as
select
  m.lge_group_id as MMB_GROUP_ID,
  m.member_id as MMB_MEMBER_ID,
  m.lge_month as MMB_MONTH,
  sum(m.delta_cents)::bigint as MMB_NET_CENTS
from (
  select e.lge_group_id, e.lge_month, e.lge_creditor_id as member_id, e.lge_amount_cents as delta_cents
  from LEDGER_ENTRY e
  union all
  select e.lge_group_id, e.lge_month, e.lge_debtor_id, -e.lge_amount_cents
  from LEDGER_ENTRY e
) m
group by m.lge_group_id, m.member_id, m.lge_month;

create view MEMBER_BALANCE with (security_invoker = true) as
select
  b.mmb_group_id as MBB_GROUP_ID,
  b.mmb_member_id as MBB_MEMBER_ID,
  sum(b.mmb_net_cents)::bigint as MBB_NET_CENTS
from MEMBER_MONTH_BALANCE b
group by b.mmb_group_id, b.mmb_member_id;

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------

-- Security definer: reading MEMBER from a MEMBER policy would recurse otherwise.
create function private.is_active_member(p_group_id uuid) returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.member m
    where m.mbr_group_id = p_group_id
      and m.mbr_user_id = (select auth.uid())
      and m.mbr_left_at is null
  );
$$;

revoke all on all functions in schema private from public;
grant execute on function private.is_active_member(uuid) to authenticated;

alter table CARPOOL_GROUP enable row level security;
alter table MEMBER enable row level security;
alter table LEDGER_ENTRY enable row level security;
alter table MONTH_CLOSING enable row level security;

create policy CARPOOL_GROUP_SELECT_MEMBER on CARPOOL_GROUP
  for select to authenticated
  using (private.is_active_member(cpg_id));
create policy MEMBER_SELECT_MEMBER on MEMBER
  for select to authenticated
  using (private.is_active_member(mbr_group_id));
create policy LEDGER_ENTRY_SELECT_MEMBER on LEDGER_ENTRY
  for select to authenticated
  using (private.is_active_member(lge_group_id));
create policy MONTH_CLOSING_SELECT_MEMBER on MONTH_CLOSING
  for select to authenticated
  using (private.is_active_member(mcl_group_id));

-- ---------------------------------------------------------------------------
-- Privileges: the app only reads; nobody updates or deletes the ledger
-- ---------------------------------------------------------------------------

revoke all on CARPOOL_GROUP, MEMBER, LEDGER_ENTRY, MONTH_CLOSING from anon, authenticated;
revoke all on MEMBER_MONTH_BALANCE, MEMBER_BALANCE from anon, authenticated;
grant select on CARPOOL_GROUP, MEMBER, LEDGER_ENTRY, MONTH_CLOSING to authenticated;
grant select on MEMBER_MONTH_BALANCE, MEMBER_BALANCE to authenticated;

-- The server bypasses row level security but not these revocations nor the triggers.
revoke update, delete, truncate on LEDGER_ENTRY, MONTH_CLOSING from service_role;
