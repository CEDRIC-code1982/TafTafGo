-- Notifications.
--
-- Rules enforced here, in the database, whatever the client:
-- - a phone belongs to the last account that used it, and an account keeps ten phones;
-- - passengers hear about a new time or a cancelled car, never about a price or seats;
-- - several changes in a row make one message, with the times known before the first one,
--   even when a first message has not left yet, or may still fail;
-- - whoever got in between two of these changes knew other times, and reads the current ones
--   instead; when the changes cancel each other out, nobody else is told;
-- - a message about a trip leaves only for someone still aboard, never while a newer change
--   waits to be announced, and never after a newer message;
-- - a message about money is prepared from Monday to Friday, between 07:30 and 20:00 in the
--   group's time zone (from 09:00 for a closed month), and never holds an amount nor the
--   name of a person;
-- - a message is tried three times, and is dropped once it is of no use any more;
-- - a message that Expo refuses does not take down those sent with it: after a request that
--   failed, each message leaves alone.
--
-- Four steps, so that a failure of the network never blocks a trip nor a payment:
-- 1. triggers write down what changed, in the transaction of the change;
-- 2. every minute, the prepare_* functions turn these notices into messages, one per phone;
-- 3. send_pushes hands them to Expo through pg_net, which sends after the commit;
-- 4. the answers, then the receipts, say what became of each message.
--
-- Locks: the functions run by cron work beside people using the app, and never wait for a
-- trip, a transfer, a group or a phone held by someone else. They skip it and come back a
-- minute later. They cannot be part of a deadlock with update_trip or delete_account.
--
-- What the app receives when a message is tapped (PSH_DATA):
-- - about a trip: {"screen": "DAY", "groupId": "<uuid>", "date": "2027-01-08"};
-- - about money: {"screen": "BALANCES", "groupId": "<uuid>"}.

create extension if not exists pg_net with schema extensions;

-- ---------------------------------------------------------------------------
-- Tables, outside the API
-- ---------------------------------------------------------------------------

create function private.is_push_token(p_push_token text) returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_push_token ~ '^Expo(nent)?PushToken\[[A-Za-z0-9_-]{1,100}\]$';
$$;

create table private.PHONE (
  PHN_PUSH_TOKEN text primary key check (private.is_push_token(PHN_PUSH_TOKEN)),
  PHN_USER_ID uuid not null references auth.users (id) on delete cascade,
  PHN_PLATFORM text not null check (PHN_PLATFORM in ('ios', 'android')),
  PHN_RENEWED_AT timestamptz not null
);

create index PHONE_USER_INDEX on private.PHONE (PHN_USER_ID);

-- The change of a trip not announced yet. No author: a reference to the driver would
-- erase the cancellation notice when the driver deletes their account.
create table private.TRIP_NOTICE (
  TRN_TRIP_ID uuid primary key references public.TRIP (TRP_ID) on delete cascade,
  TRN_KIND text not null check (TRN_KIND in ('TIMES_CHANGED', 'CANCELLED')),
  -- Times before the first change not announced, or before the last one when
  -- TRN_JOINED_FROM is set. Null for a trip cancelled without any change of time.
  TRN_OLD_DEPARTURE_TIME time,
  TRN_OLD_RETURN_TIME time,
  -- The first change not announced: never moved by the next ones. The clock, not the start
  -- of the transaction, like TRN_CHANGED_AT.
  TRN_FIRST_CHANGED_AT timestamptz not null default clock_timestamp(),
  -- The last change: the wait starts again at each one.
  TRN_CHANGED_AT timestamptz not null,
  -- Set when the trip is back to the times known before the first change: only those who
  -- got in from then on saw other times, and are told. Null when everyone is.
  TRN_JOINED_FROM timestamptz
);

create table private.TRANSFER_NOTICE (
  TFN_TRANSFER_ID uuid primary key references public.TRANSFER (TRF_ID) on delete cascade,
  TFN_KIND text not null check (TFN_KIND in ('DECLARED', 'REFUSED')),
  TFN_CHANGED_AT timestamptz not null
);

-- What a group was told about a closed month, even when nobody had a phone: a phone
-- registered later in the month must not receive old news.
create table private.MONTH_NOTICE (
  MTN_GROUP_ID uuid not null references public.CARPOOL_GROUP (CPG_ID) on delete cascade,
  MTN_MONTH date not null,
  MTN_DAY date not null,
  MTN_KIND text not null check (MTN_KIND in ('CLOSED', 'REMINDER')),
  primary key (MTN_GROUP_ID, MTN_MONTH, MTN_DAY)
);

-- One row per message and per phone.
create table private.PUSH (
  PSH_ID bigint generated always as identity primary key,
  PSH_PUSH_TOKEN text not null references private.PHONE (PHN_PUSH_TOKEN) on delete cascade,
  PSH_GROUP_ID uuid not null references public.CARPOOL_GROUP (CPG_ID) on delete cascade,
  -- What the message is about: exactly one of the three.
  PSH_TRIP_ID uuid references public.TRIP (TRP_ID) on delete cascade,
  PSH_TRANSFER_ID uuid references public.TRANSFER (TRF_ID) on delete cascade,
  PSH_MONTH date,
  PSH_KIND text not null check (
    PSH_KIND in ('TIMES_CHANGED', 'CANCELLED', 'DECLARED', 'REFUSED', 'CLOSED', 'REMINDER')
  ),
  PSH_TITLE text not null,
  PSH_BODY text not null,
  PSH_DATA jsonb not null,
  -- For TIMES_CHANGED only: the old times this message starts from. A newer message starts
  -- from them too, as long as this one may not arrive. Null when the message gives the
  -- current times alone, to someone who got in between two changes.
  PSH_OLD_DEPARTURE_TIME time,
  PSH_OLD_RETURN_TIME time,
  PSH_STATUS text not null default 'WAITING' check (
    PSH_STATUS in ('WAITING', 'SENDING', 'ACCEPTED', 'DELIVERED', 'FAILED')
  ),
  PSH_TRIES int not null default 0,
  PSH_FIRST_TRIED_AT timestamptz,
  -- When the next step is due: the attempt of a WAITING message, giving up on the answer
  -- of a SENDING one, asking for the receipt of an ACCEPTED one.
  PSH_NEXT_TRY_AT timestamptz not null,
  -- Null for a message about money until its first attempt.
  PSH_EXPIRES_AT timestamptz,
  -- While WAITING, whether the next attempt has a request of its own: the last one failed, and
  -- any message of its request may be the cause. From SENDING on, whether the request held
  -- this message only.
  PSH_IS_ALONE boolean not null default false,
  PSH_REQUEST_ID bigint,
  -- Rank in the request, from 0: Expo answers in the order of the messages.
  PSH_POSITION int,
  PSH_TICKET_ID text,
  PSH_RECEIPT_REQUEST_ID bigint,
  PSH_CREATED_AT timestamptz not null,
  check (num_nonnulls(PSH_TRIP_ID, PSH_TRANSFER_ID, PSH_MONTH) = 1)
);

create index PUSH_TOKEN_INDEX on private.PUSH (PSH_PUSH_TOKEN);
create index PUSH_GROUP_INDEX on private.PUSH (PSH_GROUP_ID);
create index PUSH_TRIP_INDEX on private.PUSH (PSH_TRIP_ID);
create index PUSH_TRANSFER_INDEX on private.PUSH (PSH_TRANSFER_ID);
create index PUSH_DUE_INDEX on private.PUSH (PSH_STATUS, PSH_NEXT_TRY_AT)
  where PSH_STATUS in ('WAITING', 'SENDING', 'ACCEPTED');

alter table private.PHONE enable row level security;
alter table private.TRIP_NOTICE enable row level security;
alter table private.TRANSFER_NOTICE enable row level security;
alter table private.MONTH_NOTICE enable row level security;
alter table private.PUSH enable row level security;
revoke all on private.PHONE from public, anon, authenticated;
revoke all on private.TRIP_NOTICE from public, anon, authenticated;
revoke all on private.TRANSFER_NOTICE from public, anon, authenticated;
revoke all on private.MONTH_NOTICE from public, anon, authenticated;
revoke all on private.PUSH from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- The phones of an account
-- ---------------------------------------------------------------------------

create function public.register_phone(p_push_token text, p_platform text) returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_owner_id uuid;
begin
  -- A session outlives its account by up to an hour. Held, so that the account cannot go
  -- before the phone is written.
  perform 1 from auth.users u where u.id = v_user_id for key share;
  if not found then
    raise exception 'NOT_AUTHENTICATED' using detail = 'Sign in to receive notifications';
  end if;
  if private.is_push_token(p_push_token) is not true then
    raise exception 'PUSH_TOKEN_INVALID' using detail = 'Expected an Expo push token';
  end if;
  if p_platform is null or p_platform not in ('ios', 'android') then
    raise exception 'PLATFORM_INVALID' using detail = 'Expected ios or android';
  end if;

  select p.phn_user_id into v_owner_id
    from private.phone p where p.phn_push_token = p_push_token
    for update;

  -- The clock, not the start of the transaction: the limit below needs the real order.
  insert into private.phone (phn_push_token, phn_user_id, phn_platform, phn_renewed_at)
    values (p_push_token, v_user_id, p_platform, clock_timestamp())
    on conflict (phn_push_token) do update
      set phn_user_id = excluded.phn_user_id,
        phn_platform = excluded.phn_platform,
        phn_renewed_at = excluded.phn_renewed_at;

  -- The next person to use the phone must not read the messages of the previous one.
  if v_owner_id is distinct from v_user_id then
    delete from private.push p
      where p.psh_push_token = p_push_token
        and p.psh_status in ('WAITING', 'SENDING', 'ACCEPTED');
  end if;

  delete from private.phone p
    where p.phn_push_token in (
      select o.phn_push_token
      from private.phone o
      where o.phn_user_id = v_user_id
      order by o.phn_renewed_at desc, o.phn_push_token
      offset 10
    );
end;
$$;

-- Open to anon, and whoever owns the phone: a sign-out without network is sent again at the
-- next launch, when no session is left. The address cannot be guessed, so knowing it proves
-- the phone, and nothing is returned, so a wrong one learns nothing.
create function public.unregister_phone(p_push_token text) returns void
language sql
volatile
security definer
set search_path = ''
as $$
  delete from private.phone p where p.phn_push_token = p_push_token;
$$;

revoke all on function
  public.register_phone(text, text),
  public.unregister_phone(text)
  from public, anon;
grant execute on function public.register_phone(text, text) to authenticated;
grant execute on function public.unregister_phone(text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Writing down what changed
-- ---------------------------------------------------------------------------

-- These triggers only write a notice: an error here would block the trip or the payment.
--
-- The clock, not the start of the transaction: several changes of one transaction, and the
-- passengers who got in between two changes, need their real order.
create function private.note_trip_change() returns trigger
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if old.trp_cancelled_at is not null then
    return null;
  end if;

  if new.trp_cancelled_at is null then
    -- The times kept are those before the first change. A notice meant for the last ones to
    -- get in holds other times: everyone else knows those that this change replaces.
    insert into private.trip_notice as n (
      trn_trip_id, trn_kind, trn_old_departure_time, trn_old_return_time, trn_changed_at
    )
      values (
        new.trp_id, 'TIMES_CHANGED', old.trp_departure_time, old.trp_return_time,
        clock_timestamp()
      )
      on conflict (trn_trip_id) do update
        set trn_old_departure_time = case
            when n.trn_joined_from is null then n.trn_old_departure_time
            else excluded.trn_old_departure_time
          end,
          trn_old_return_time = case
            when n.trn_joined_from is null then n.trn_old_return_time
            else excluded.trn_old_return_time
          end,
          trn_changed_at = excluded.trn_changed_at,
          trn_joined_from = null;

    -- Back to the times known before the first change: only whoever got in since then saw
    -- other times. The notice no longer holds the current times, so the next statement
    -- leaves it alone.
    update private.trip_notice n
      set trn_old_departure_time = old.trp_departure_time,
        trn_old_return_time = old.trp_return_time,
        trn_joined_from = n.trn_first_changed_at
      where n.trn_trip_id = new.trp_id
        and n.trn_old_departure_time = new.trp_departure_time
        and n.trn_old_return_time = new.trp_return_time
        and exists (
          select 1 from public.trip_member tm
          where tm.tmb_trip_id = new.trp_id and tm.tmb_joined_at >= n.trn_first_changed_at
        );

    -- Nobody did: these are the times everyone knows, and there is nothing to say.
    delete from private.trip_notice n
      where n.trn_trip_id = new.trp_id
        and n.trn_old_departure_time = new.trp_departure_time
        and n.trn_old_return_time = new.trp_return_time;
  elsif exists (
    select 1 from public.carpool_group g
    where g.cpg_id = new.trp_group_id
      and (old.trp_date + old.trp_departure_time) at time zone g.cpg_time_zone > now()
  ) then
    -- Every passenger is concerned, whoever the pending notice was meant for.
    insert into private.trip_notice (trn_trip_id, trn_kind, trn_changed_at)
      values (new.trp_id, 'CANCELLED', clock_timestamp())
      on conflict (trn_trip_id) do update
        set trn_kind = excluded.trn_kind,
          trn_changed_at = excluded.trn_changed_at,
          trn_joined_from = null;
  else
    -- A past trip nobody validated: its passengers have nothing left to plan.
    delete from private.trip_notice n where n.trn_trip_id = new.trp_id;
  end if;

  return null;
end;
$$;

create trigger TRIP_NOTE_CHANGE
  after update on public.TRIP
  for each row
  when (
    old.trp_departure_time is distinct from new.trp_departure_time
    or old.trp_return_time is distinct from new.trp_return_time
    or old.trp_cancelled_at is distinct from new.trp_cancelled_at
  )
  execute function private.note_trip_change();

create function private.note_transfer_change() returns trigger
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_debtor_id uuid;
  v_creditor_id uuid;
begin
  select d.mbr_user_id, c.mbr_user_id into v_debtor_id, v_creditor_id
    from public.member d
    join public.member c on c.mbr_id = new.trf_creditor_id
    where d.mbr_id = new.trf_debtor_id;

  -- Someone who left and came back is two members, and needs no message from themselves.
  if v_debtor_id = v_creditor_id then
    return null;
  end if;

  if new.trf_declared_at is not null then
    insert into private.transfer_notice (tfn_transfer_id, tfn_kind, tfn_changed_at)
      values (new.trf_id, 'DECLARED', now())
      on conflict (tfn_transfer_id) do update
        set tfn_kind = excluded.tfn_kind, tfn_changed_at = excluded.tfn_changed_at;
  elsif new.trf_confirmed_at is null and auth.uid() = v_creditor_id then
    insert into private.transfer_notice (tfn_transfer_id, tfn_kind, tfn_changed_at)
      values (new.trf_id, 'REFUSED', now())
      on conflict (tfn_transfer_id) do update
        set tfn_kind = excluded.tfn_kind, tfn_changed_at = excluded.tfn_changed_at;
  else
    -- Withdrawn by the debtor, who knows it already.
    delete from private.transfer_notice n where n.tfn_transfer_id = new.trf_id;
  end if;

  return null;
end;
$$;

create trigger TRANSFER_NOTE_CHANGE
  after update of trf_declared_at on public.TRANSFER
  for each row
  when ((old.trf_declared_at is null) <> (new.trf_declared_at is null))
  execute function private.note_transfer_change();

-- ---------------------------------------------------------------------------
-- Words
-- ---------------------------------------------------------------------------

-- Arrays, not to_char: its month names depend on the locale of the server.
create function private.french_month(p_date date) returns text
language sql
immutable
set search_path = ''
as $$
  select (array[
    'janvier', 'février', 'mars', 'avril', 'mai', 'juin',
    'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'
  ])[extract(month from p_date)::int];
$$;

-- « vendredi 1er janvier », « jeudi 8 janvier ».
create function private.french_day(p_date date) returns text
language sql
stable
set search_path = ''
as $$
  select format(
    '%s %s %s',
    (array['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'])[
      extract(isodow from p_date)::int
    ],
    case extract(day from p_date)::int
      when 1 then '1er'
      else extract(day from p_date)::int::text
    end,
    private.french_month(p_date)
  );
$$;

-- « départ à 08:15 au lieu de 08:05 », or null when the time did not move.
create function private.describe_new_time(p_label text, p_new time, p_old time) returns text
language sql
stable
set search_path = ''
as $$
  select case
    when p_new <> p_old then format(
      '%s à %s au lieu de %s', p_label, to_char(p_new, 'HH24:MI'), to_char(p_old, 'HH24:MI')
    )
  end;
$$;

-- « (Équipe Nord) » after a title, only for someone who belongs to several groups.
create function private.group_suffix(p_user_id uuid, p_group_id uuid) returns text
language sql
stable
set search_path = ''
as $$
  select case
    when exists (
      select 1 from public.member m
      where m.mbr_user_id = p_user_id
        and m.mbr_group_id <> p_group_id
        and m.mbr_left_at is null
    ) then (
      select format(' (%s)', g.cpg_name) from public.carpool_group g where g.cpg_id = p_group_id
    )
    else ''
  end;
$$;

create function private.month_push_title(p_kind text, p_month date) returns text
language sql
stable
set search_path = ''
as $$
  select case p_kind
    when 'CLOSED' then format(
      '%s%s est clos',
      upper(left(private.french_month(p_month), 1)),
      substr(private.french_month(p_month), 2)
    )
    else 'Petit rappel'
  end;
$$;

create function private.month_push_body(p_kind text, p_month date, p_count int) returns text
language sql
stable
set search_path = ''
as $$
  select case
    when p_kind = 'CLOSED' and p_count = 1 then 'Un remboursement t’attend dans Soldes.'
    when p_kind = 'CLOSED' then format('%s remboursements t’attendent dans Soldes.', p_count)
    when p_count = 1 then format(
      'Un remboursement pour %s t’attend. Déjà payé ? Dis-le dans Soldes.',
      private.french_month(p_month)
    )
    else format(
      '%s remboursements pour %s t’attendent. Déjà payé ? Dis-le dans Soldes.',
      p_count,
      private.french_month(p_month)
    )
  end;
$$;

-- ---------------------------------------------------------------------------
-- Preparing the messages
-- ---------------------------------------------------------------------------

-- The phones of these people, held until the end of the transaction, or null when one of
-- them is busy: the caller then keeps its notice and tries again a minute later, so that a
-- phone skipped does not lose the message. Share, not key share: a phone must not change
-- hands between this reading and the message written for its owner.
create function private.hold_phones(p_user_ids uuid[]) returns text[]
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_push_tokens text[];
begin
  v_push_tokens := array(
    select p.phn_push_token from private.phone p
    where p.phn_user_id = any (p_user_ids)
    for share skip locked
  );

  if exists (
    select 1 from private.phone p
    where p.phn_user_id = any (p_user_ids) and p.phn_push_token <> all (v_push_tokens)
  ) then
    return null;
  end if;

  return v_push_tokens;
end;
$$;

-- Two minutes after the last change, or at once when a departure is near. A trip of today
-- or tomorrow is worth a message at any hour, a later one waits for the morning.
create function private.is_trip_notice_ready(
  p_now timestamptz,
  p_changed_at timestamptz,
  p_first_departure_at timestamptz,
  p_local_now timestamp,
  p_trip_date date
) returns boolean
language sql
stable
set search_path = ''
as $$
  select p_now >= p_first_departure_at - interval '1 hour'
    or (
      p_now >= p_changed_at + interval '2 minutes'
      and (p_trip_date <= p_local_now::date + 1 or p_local_now::time >= '07:30')
    );
$$;

create function private.prepare_trip_pushes(p_now timestamptz) returns void
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_notice record;
  v_driver_id uuid;
  v_driver_name text;
  v_push_tokens text[];
  v_expires_at timestamptz;
  v_late_push_tokens text[];
  v_old_departure_time time;
  v_old_return_time time;
  v_title text;
  v_body text;
  v_late_body text;
begin
  -- Share on the trip, not key share: the times read here stay the real ones.
  for v_notice in
    select
      n.trn_trip_id, n.trn_kind, n.trn_first_changed_at, n.trn_changed_at, n.trn_joined_from,
      t.trp_group_id, t.trp_driver_id, t.trp_date, t.trp_validated_at,
      t.trp_departure_time, t.trp_return_time,
      coalesce(n.trn_old_departure_time, t.trp_departure_time) as old_departure_time,
      coalesce(n.trn_old_return_time, t.trp_return_time) as old_return_time,
      (t.trp_date + t.trp_departure_time) at time zone g.cpg_time_zone as departs_at,
      (t.trp_date + coalesce(n.trn_old_departure_time, t.trp_departure_time))
        at time zone g.cpg_time_zone as old_departs_at,
      p_now at time zone g.cpg_time_zone as local_now
    from private.trip_notice n
    join public.trip t on t.trp_id = n.trn_trip_id
    join public.carpool_group g on g.cpg_id = t.trp_group_id
    for update of n skip locked
    for share of t skip locked
    for key share of g skip locked
  loop
    v_expires_at :=
      greatest(v_notice.departs_at, v_notice.old_departs_at) + interval '30 minutes';

    -- Compared with the times of the notice only: when nothing changed since the last
    -- message, that message, even still waiting, tells the truth and stays.
    if p_now >= v_expires_at
      or v_notice.trp_validated_at is not null
      or (
        v_notice.trn_kind = 'TIMES_CHANGED'
        and v_notice.trp_departure_time = v_notice.old_departure_time
        and v_notice.trp_return_time = v_notice.old_return_time
      ) then
      delete from private.trip_notice n where n.trn_trip_id = v_notice.trn_trip_id;
      continue;
    end if;

    continue when not private.is_trip_notice_ready(
      p_now,
      v_notice.trn_changed_at,
      least(v_notice.departs_at, v_notice.old_departs_at),
      v_notice.local_now,
      v_notice.trp_date
    );

    -- Both are null once the driver has deleted their account.
    select m.mbr_user_id, p.prf_first_name into v_driver_id, v_driver_name
      from public.member m
      left join public.profile p on p.prf_user_id = m.mbr_user_id
      where m.mbr_id = v_notice.trp_driver_id;

    -- Whoever joined after the last change saw the new times. When the trip is back to its
    -- first times, whoever joined before the first change saw them too.
    v_push_tokens := private.hold_phones(array(
      select m.mbr_user_id
      from public.trip_member tm
      join public.member m on m.mbr_id = tm.tmb_member_id
      where tm.tmb_trip_id = v_notice.trn_trip_id
        and tm.tmb_joined_at < v_notice.trn_changed_at
        and (
          v_notice.trn_joined_from is null or tm.tmb_joined_at >= v_notice.trn_joined_from
        )
        and m.mbr_left_at is null
        and m.mbr_user_id is not null
        and m.mbr_user_id is distinct from v_driver_id
    ));
    continue when v_push_tokens is null;

    if v_notice.trn_kind = 'CANCELLED' then
      v_title := format(
        'Ta voiture de %s est annulée', private.french_day(v_notice.trp_date)
      );
      v_body := format(
        '%s ne part plus. Regarde les autres voitures du jour.',
        coalesce('La voiture de ' || v_driver_name, 'Cette voiture')
      );
      v_late_push_tokens := '{}';
      v_old_departure_time := null;
      v_old_return_time := null;
    else
      -- An earlier change may not be known yet: its message still waits, or is in flight and
      -- may fail, and is then dropped in favour of this one. The new message tells both
      -- changes, from the first old time that differs from the current one. A time that came
      -- back is thus told against the time in between, which someone may have read.
      select
        coalesce(
          (array_agg(w.psh_old_departure_time order by w.psh_id)
            filter (where w.psh_old_departure_time <> v_notice.trp_departure_time))[1],
          v_notice.old_departure_time
        ),
        coalesce(
          (array_agg(w.psh_old_return_time order by w.psh_id)
            filter (where w.psh_old_return_time <> v_notice.trp_return_time))[1],
          v_notice.old_return_time
        )
        into v_old_departure_time, v_old_return_time
        from private.push w
        where w.psh_trip_id = v_notice.trn_trip_id
          and w.psh_kind = 'TIMES_CHANGED'
          and w.psh_status in ('WAITING', 'SENDING');

      -- Whoever got in since the first change knew other times than these old ones: a time
      -- moved then undone would not be named, and they would believe the one in between. They
      -- read both current times instead, and again as long as such a message may not arrive.
      v_late_push_tokens := array(
        select p.phn_push_token from private.phone p
        where p.phn_push_token = any (v_push_tokens)
          and (
            exists (
              select 1
              from public.member m
              join public.trip_member tm on tm.tmb_member_id = m.mbr_id
              where m.mbr_user_id = p.phn_user_id
                and m.mbr_left_at is null
                and tm.tmb_trip_id = v_notice.trn_trip_id
                and tm.tmb_joined_at >= v_notice.trn_first_changed_at
            )
            or exists (
              select 1 from private.push w
              where w.psh_trip_id = v_notice.trn_trip_id
                and w.psh_push_token = p.phn_push_token
                and w.psh_kind = 'TIMES_CHANGED'
                and w.psh_status in ('WAITING', 'SENDING')
                and w.psh_old_departure_time is null
            )
          )
      );

      v_title := format('Nouvel horaire pour %s', private.french_day(v_notice.trp_date));
      v_body := format(
        '%s : %s.',
        coalesce('Voiture de ' || v_driver_name, 'Ta voiture'),
        concat_ws(
          ', ',
          private.describe_new_time(
            'départ', v_notice.trp_departure_time, v_old_departure_time
          ),
          private.describe_new_time('retour', v_notice.trp_return_time, v_old_return_time)
        )
      );
      v_late_body := format(
        '%s : départ à %s, retour à %s.',
        coalesce('Voiture de ' || v_driver_name, 'Ta voiture'),
        to_char(v_notice.trp_departure_time, 'HH24:MI'),
        to_char(v_notice.trp_return_time, 'HH24:MI')
      );
    end if;

    -- The new message replaces those that did not leave. One in flight is left alone: the
    -- phone replaces it on arrival, both have the same subject, and is_push_current drops
    -- it if it has to leave again. A message for the last ones to get in replaces theirs
    -- only: the trip is back to the times that the others are still waiting to read.
    delete from private.push p
      where p.psh_id in (
        select w.psh_id from private.push w
        where w.psh_trip_id = v_notice.trn_trip_id
          and w.psh_status = 'WAITING'
          and (
            v_notice.trn_joined_from is null or w.psh_push_token = any (v_push_tokens)
          )
        for update skip locked
      );

    insert into private.push (
      psh_push_token, psh_group_id, psh_trip_id, psh_kind, psh_title, psh_body, psh_data,
      psh_old_departure_time, psh_old_return_time,
      psh_next_try_at, psh_expires_at, psh_created_at
    )
      select
        held.push_token, v_notice.trp_group_id, v_notice.trn_trip_id, v_notice.trn_kind,
        v_title,
        case when held.push_token = any (v_late_push_tokens) then v_late_body else v_body end,
        jsonb_build_object(
          'screen', 'DAY', 'groupId', v_notice.trp_group_id, 'date', v_notice.trp_date
        ),
        case when held.push_token <> all (v_late_push_tokens) then v_old_departure_time end,
        case when held.push_token <> all (v_late_push_tokens) then v_old_return_time end,
        p_now, v_expires_at, p_now
      from unnest(v_push_tokens) as held (push_token);

    delete from private.trip_notice n where n.trn_trip_id = v_notice.trn_trip_id;
  end loop;
end;
$$;

-- Monday to Friday, until 20:00.
create function private.is_money_time(p_local_now timestamp, p_opens_at time) returns boolean
language sql
immutable
set search_path = ''
as $$
  select extract(isodow from p_local_now) <= 5
    and p_local_now::time >= p_opens_at
    and p_local_now::time < '20:00';
$$;

-- The account behind a member, or null if it cannot open the balances of the group: the
-- app shows them to active members only. A transfer may hold an older stay of someone who
-- came back, hence the comparison by account.
create function private.find_active_user(p_member_id uuid) returns uuid
language sql
stable
set search_path = ''
as $$
  select a.mbr_user_id
  from public.member m
  join public.member a
    on a.mbr_group_id = m.mbr_group_id and a.mbr_user_id = m.mbr_user_id
  where m.mbr_id = p_member_id and a.mbr_left_at is null;
$$;

-- Whether the transfer is still as the message says.
create function private.is_transfer_still(p_transfer_id uuid, p_kind text) returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (
    select 1 from public.transfer t
    where t.trf_id = p_transfer_id
      and t.trf_confirmed_at is null
      and (t.trf_declared_at is not null) = (p_kind = 'DECLARED')
  );
$$;

create function private.prepare_transfer_pushes(p_now timestamptz) returns void
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_notice record;
  v_push_tokens text[];
begin
  for v_notice in
    select
      n.tfn_transfer_id, n.tfn_kind, t.trf_group_id,
      case n.tfn_kind
        when 'DECLARED' then t.trf_creditor_id
        else t.trf_debtor_id
      end as recipient_id
    from private.transfer_notice n
    join public.transfer t on t.trf_id = n.tfn_transfer_id
    join public.carpool_group g on g.cpg_id = t.trf_group_id
    where n.tfn_changed_at <= p_now - interval '2 minutes'
      and private.is_money_time(p_now at time zone g.cpg_time_zone, '07:30')
    for update of n skip locked
    for share of t skip locked
    for key share of g skip locked
  loop
    if private.is_transfer_still(v_notice.tfn_transfer_id, v_notice.tfn_kind) then
      v_push_tokens := private.hold_phones(
        array[private.find_active_user(v_notice.recipient_id)]
      );
      continue when v_push_tokens is null;

      insert into private.push (
        psh_push_token, psh_group_id, psh_transfer_id, psh_kind, psh_title, psh_body,
        psh_data, psh_next_try_at, psh_created_at
      )
        select
          held.push_token, v_notice.trf_group_id, v_notice.tfn_transfer_id,
          v_notice.tfn_kind,
          case v_notice.tfn_kind
            when 'DECLARED' then 'Paiement à confirmer'
            else 'Un paiement est à revoir'
          end,
          case v_notice.tfn_kind
            when 'DECLARED' then 'Ouvre Soldes pour répondre.'
            else 'Ouvre Soldes pour voir lequel.'
          end,
          jsonb_build_object('screen', 'BALANCES', 'groupId', v_notice.trf_group_id),
          p_now, p_now
        from unnest(v_push_tokens) as held (push_token);
    end if;

    delete from private.transfer_notice n where n.tfn_transfer_id = v_notice.tfn_transfer_id;
  end loop;
end;
$$;

-- The people who still have something to pay for a closed month, and how many transfers.
-- A creditor without an account counts at the closing: declaring that payment settles it
-- at once, so there is something to do. The reminder leaves it out: nobody waits for that
-- money.
create function private.list_month_debtors(p_group_id uuid, p_month date, p_kind text)
returns table (debtor_user_id uuid, transfer_count int)
language sql
stable
set search_path = ''
as $$
  select a.mbr_user_id, count(*)::int
  from public.transfer t
  join public.member d on d.mbr_id = t.trf_debtor_id
  join public.member c on c.mbr_id = t.trf_creditor_id
  -- Active members only: nobody else can open these balances.
  join public.member a
    on a.mbr_group_id = d.mbr_group_id
      and a.mbr_user_id = d.mbr_user_id
      and a.mbr_left_at is null
  where t.trf_group_id = p_group_id
    and t.trf_month = p_month
    and t.trf_declared_at is null
    and t.trf_confirmed_at is null
    and c.mbr_user_id is distinct from d.mbr_user_id
    and (p_kind = 'CLOSED' or c.mbr_user_id is not null)
  group by a.mbr_user_id;
$$;

create function private.prepare_month_pushes(p_now timestamptz) returns void
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_closing record;
  v_kind text;
  v_push_tokens text[];
begin
  -- The last month, once closed, in the groups told nothing today.
  for v_closing in
    select
      c.mcl_group_id, c.mcl_month,
      (p_now at time zone g.cpg_time_zone)::date as today,
      exists (
        select 1 from private.month_notice n
        where n.mtn_group_id = c.mcl_group_id
          and n.mtn_month = c.mcl_month
          and n.mtn_kind = 'CLOSED'
      ) as is_closing_told
    from public.carpool_group g
    join public.month_closing c on c.mcl_group_id = g.cpg_id
    where c.mcl_month = (
        date_trunc('month', p_now at time zone g.cpg_time_zone) - interval '1 month'
      )::date
      and private.is_money_time(p_now at time zone g.cpg_time_zone, '09:00')
      and not exists (
        select 1 from private.month_notice n
        where n.mtn_group_id = c.mcl_group_id
          and n.mtn_month = c.mcl_month
          and n.mtn_day = (p_now at time zone g.cpg_time_zone)::date
      )
    for key share of g skip locked
  loop
    -- Mondays from the 4th to the 17th: two reminders at most.
    v_kind := case
      when not v_closing.is_closing_told then 'CLOSED'
      when extract(isodow from v_closing.today) = 1
        and extract(day from v_closing.today) between 4 and 17 then 'REMINDER'
    end;
    continue when v_kind is null;

    v_push_tokens := private.hold_phones(array(
      select d.debtor_user_id
      from private.list_month_debtors(v_closing.mcl_group_id, v_closing.mcl_month, v_kind) d
    ));
    continue when v_push_tokens is null;

    insert into private.push (
      psh_push_token, psh_group_id, psh_month, psh_kind, psh_title, psh_body, psh_data,
      psh_next_try_at, psh_created_at
    )
      select
        p.phn_push_token, v_closing.mcl_group_id, v_closing.mcl_month, v_kind,
        private.month_push_title(v_kind, v_closing.mcl_month)
          || private.group_suffix(d.debtor_user_id, v_closing.mcl_group_id),
        private.month_push_body(v_kind, v_closing.mcl_month, d.transfer_count),
        jsonb_build_object('screen', 'BALANCES', 'groupId', v_closing.mcl_group_id),
        p_now, p_now
      from private.list_month_debtors(v_closing.mcl_group_id, v_closing.mcl_month, v_kind) d
      join private.phone p on p.phn_user_id = d.debtor_user_id
      where p.phn_push_token = any (v_push_tokens);

    insert into private.month_notice (mtn_group_id, mtn_month, mtn_day, mtn_kind)
      values (v_closing.mcl_group_id, v_closing.mcl_month, v_closing.today, v_kind);
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- Sending
-- ---------------------------------------------------------------------------

-- Whether a message is still worth an attempt. One about money must still tell the truth.
-- One about a trip must be the last one for its phone: an older one, back in the queue after
-- a failed attempt, would take the place of the newer one on the phone. Its reader must also
-- still be aboard, which holds for a cancelled trip: its passengers stay on it.
create function private.is_push_current(p_push private.PUSH) returns boolean
language sql
stable
set search_path = ''
as $$
  select case
    when p_push.psh_transfer_id is not null then
      private.is_transfer_still(p_push.psh_transfer_id, p_push.psh_kind)
    when p_push.psh_month is not null then exists (
      select 1
      from private.list_month_debtors(p_push.psh_group_id, p_push.psh_month, p_push.psh_kind) d
      join private.phone p on p.phn_user_id = d.debtor_user_id
      where p.phn_push_token = p_push.psh_push_token
    )
    else not exists (
      select 1 from private.push n
      where n.psh_trip_id = p_push.psh_trip_id
        and n.psh_push_token = p_push.psh_push_token
        and n.psh_created_at > p_push.psh_created_at
    ) and exists (
      select 1
      from private.phone p
      join public.member m on m.mbr_user_id = p.phn_user_id and m.mbr_left_at is null
      join public.trip_member tm on tm.tmb_member_id = m.mbr_id
      where p.phn_push_token = p_push.psh_push_token
        and tm.tmb_trip_id = p_push.psh_trip_id
    )
  end;
$$;

-- One subject per trip, transfer or month: on the phone, a second message about it
-- replaces the first one. Expo takes 64 bytes at most.
create function private.push_subject(p_push private.PUSH) returns text
language sql
stable
set search_path = ''
as $$
  select case
    when p_push.psh_trip_id is not null then format('trip-%s', p_push.psh_trip_id)
    when p_push.psh_transfer_id is not null then format('transfer-%s', p_push.psh_transfer_id)
    else format('month-%s-%s', p_push.psh_group_id, to_char(p_push.psh_month, 'YYYY-MM'))
  end;
$$;

create function private.to_expo_message(p_push private.PUSH) returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'to', p_push.psh_push_token,
    'title', p_push.psh_title,
    'body', p_push.psh_body,
    'data', p_push.psh_data,
    'expiration', floor(extract(epoch from p_push.psh_expires_at))::bigint,
    'priority', case when p_push.psh_trip_id is not null then 'high' else 'default' end,
    'channelId', case when p_push.psh_trip_id is not null then 'trips' else 'settlements' end,
    'sound', 'default',
    'collapseId', private.push_subject(p_push),
    'tag', private.push_subject(p_push)
  );
$$;

-- The messages to send now, held until the end of the transaction: 100 at most, which is
-- what Expo takes per request. A message about a trip whose new change is not announced yet
-- stays in the queue: the message of that change replaces it, unless the change is undone.
--
-- is_push_current is checked again here, in the statement that picks the messages: a newer
-- message may have been prepared since send_pushes checked it. Its notice goes in the same
-- commit, so one reading sees the notice or the newer message, and leaves the old one.
create function private.hold_due_pushes(p_is_alone boolean, p_now timestamptz) returns bigint[]
language sql
volatile
set search_path = ''
as $$
  select array(
    select w.psh_id from private.push w
    where w.psh_status = 'WAITING'
      and w.psh_is_alone = p_is_alone
      and w.psh_next_try_at <= p_now
      and not exists (
        select 1 from private.trip_notice n where n.trn_trip_id = w.psh_trip_id
      )
      and private.is_push_current(w)
    order by w.psh_next_try_at, w.psh_id
    limit 100
    for update skip locked
  );
$$;

-- One attempt, in one request, for messages held by the caller.
create function private.post_pushes(p_ids bigint[], p_now timestamptz) returns void
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_request_id bigint;
begin
  -- Five minutes to answer: pg_net loses its queue when the server crashes.
  update private.push p
    set psh_status = 'SENDING',
      psh_tries = p.psh_tries + 1,
      psh_first_tried_at = coalesce(p.psh_first_tried_at, p_now),
      psh_expires_at = coalesce(p.psh_expires_at, p_now + interval '1 day'),
      psh_next_try_at = p_now + interval '5 minutes',
      psh_is_alone = (cardinality(p_ids) = 1),
      psh_position = s.place - 1
    from unnest(p_ids) with ordinality as s (id, place)
    where p.psh_id = s.id;

  select net.http_post(
    url := 'https://exp.host/--/api/v2/push/send',
    body := jsonb_agg(private.to_expo_message(p) order by p.psh_position),
    timeout_milliseconds := 10000
  ) into v_request_id
    from private.push p where p.psh_id = any (p_ids);

  update private.push p set psh_request_id = v_request_id where p.psh_id = any (p_ids);
end;
$$;

create function private.send_pushes(p_now timestamptz) returns void
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_ids bigint[];
  v_id bigint;
begin
  -- A message kept in the queue by a change not announced yet expires here like any other.
  update private.push p set psh_status = 'FAILED'
    where p.psh_id in (
      select w.psh_id from private.push w
      where w.psh_status = 'WAITING'
        and w.psh_next_try_at <= p_now
        and (w.psh_expires_at <= p_now or not private.is_push_current(w))
      for update skip locked
    );

  -- What five requests leave goes a minute later.
  for v_batch in 1..5 loop
    v_ids := private.hold_due_pushes(false, p_now);
    exit when cardinality(v_ids) = 0;
    perform private.post_pushes(v_ids, p_now);
  end loop;

  foreach v_id in array private.hold_due_pushes(true, p_now) loop
    perform private.post_pushes(array[v_id], p_now);
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- Reading the answers
-- ---------------------------------------------------------------------------

-- The "data" of an answer, or null when there is none to read. The cast is tried rather
-- than tested: some valid JSON (a \u0000) is still refused by jsonb, and an error here
-- would come back every minute and hold every other message.
create function private.read_expo_data(p_status_code int, p_content text) returns jsonb
language plpgsql
stable
set search_path = ''
as $$
begin
  if p_status_code is distinct from 200 then
    return null;
  end if;

  return p_content::jsonb -> 'data';
exception
  when data_exception then
    return null;
end;
$$;

-- Attempts leave 0, 5 and 15 minutes after the first one. The next one is made alone: when
-- one message is what makes a request fail or stay without an answer, the others get through.
create function private.retry_pushes(p_ids bigint[]) returns void
language sql
volatile
set search_path = ''
as $$
  update private.push p
    set psh_status = case when p.psh_tries >= 3 then 'FAILED' else 'WAITING' end,
      psh_next_try_at = p.psh_first_tried_at
        + case when p.psh_tries = 1 then interval '5 minutes' else interval '15 minutes' end,
      psh_is_alone = true,
      psh_request_id = null
    where p.psh_id = any (p_ids);
$$;

-- The app was removed from these phones. One held by someone else is skipped: the next
-- message sent to it gives the same answer.
create function private.forget_phones(p_push_tokens text[]) returns void
language sql
volatile
set search_path = ''
as $$
  delete from private.phone p
    where p.phn_push_token in (
      select h.phn_push_token from private.phone h
      where h.phn_push_token = any (p_push_tokens)
      for update skip locked
    );
$$;

-- Only DeviceNotRegistered speaks of the phone. InvalidCredentials or MismatchSenderId
-- speak of our own settings: the message fails, the phone stays.
create function private.apply_push_answer(
  p_request_id bigint, p_status_code int, p_content text, p_now timestamptz
) returns void
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_ids bigint[];
  v_data jsonb := private.read_expo_data(p_status_code, p_content);
begin
  v_ids := array(
    select p.psh_id from private.push p
    where p.psh_request_id = p_request_id and p.psh_status = 'SENDING'
    for update skip locked
  );

  -- Refused as a whole, and would be again: only 429 (too many requests) passes with time.
  -- One bad message is enough for that, and the answer does not say which: each one leaves
  -- again at once, alone, and this attempt does not count. Refused alone, it fails.
  -- post_pushes wrote down whether it was alone: counting what is left of the request would
  -- be wrong, since the others may be gone with their phone. The failures come first, before
  -- the second update sets the same flag.
  if p_status_code between 400 and 499 and p_status_code <> 429 then
    update private.push p set psh_status = 'FAILED'
      where p.psh_id = any (v_ids) and p.psh_is_alone;

    update private.push p
      set psh_status = 'WAITING',
        psh_is_alone = true,
        psh_tries = p.psh_tries - 1,
        psh_next_try_at = p_now,
        psh_request_id = null
      where p.psh_id = any (v_ids) and not p.psh_is_alone;
    return;
  end if;

  if jsonb_typeof(v_data) is distinct from 'array' then
    perform private.retry_pushes(v_ids);
    return;
  end if;

  update private.push p
    set psh_status = 'ACCEPTED',
      psh_ticket_id = v_data -> p.psh_position ->> 'id',
      psh_next_try_at = p_now + interval '15 minutes'
    where p.psh_id = any (v_ids) and v_data -> p.psh_position ->> 'status' = 'ok';

  update private.push p set psh_status = 'FAILED'
    where p.psh_id = any (v_ids)
      and v_data -> p.psh_position ->> 'status' = 'error'
      and v_data -> p.psh_position #>> '{details,error}'
        is distinct from 'MessageRateExceeded';

  -- What is left was slowed down, or got no answer of its own.
  perform private.retry_pushes(array(
    select p.psh_id from private.push p
    where p.psh_id = any (v_ids) and p.psh_status = 'SENDING'
  ));

  perform private.forget_phones(array(
    select p.psh_push_token from private.push p
    where p.psh_id = any (v_ids)
      and v_data -> p.psh_position #>> '{details,error}' = 'DeviceNotRegistered'
  ));
end;
$$;

-- A receipt says whether Apple or Google took the message. Expo keeps it for a day.
create function private.request_push_receipts(p_now timestamptz) returns void
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_ids bigint[];
  v_request_id bigint;
begin
  v_ids := array(
    select p.psh_id from private.push p
    where p.psh_status = 'ACCEPTED'
      and p.psh_ticket_id is not null
      and p.psh_next_try_at <= p_now
      and p.psh_first_tried_at > p_now - interval '24 hours'
    order by p.psh_next_try_at, p.psh_id
    limit 1000
    for update skip locked
  );
  if cardinality(v_ids) = 0 then
    return;
  end if;

  select net.http_post(
    url := 'https://exp.host/--/api/v2/push/getReceipts',
    body := jsonb_build_object('ids', jsonb_agg(p.psh_ticket_id)),
    timeout_milliseconds := 10000
  ) into v_request_id
    from private.push p where p.psh_id = any (v_ids);

  update private.push p
    set psh_receipt_request_id = v_request_id,
      psh_next_try_at = p_now + interval '15 minutes'
    where p.psh_id = any (v_ids);
end;
$$;

-- A missing receipt, or a request that failed, is asked for again 15 minutes later.
create function private.apply_push_receipts(
  p_request_id bigint, p_status_code int, p_content text, p_now timestamptz
) returns void
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_ids bigint[];
  v_data jsonb := private.read_expo_data(p_status_code, p_content);
begin
  v_ids := array(
    select p.psh_id from private.push p
    where p.psh_receipt_request_id = p_request_id and p.psh_status = 'ACCEPTED'
    for update skip locked
  );

  update private.push p
    set psh_status = case v_data -> p.psh_ticket_id ->> 'status'
        when 'ok' then 'DELIVERED'
        when 'error' then 'FAILED'
        else 'ACCEPTED'
      end,
      psh_receipt_request_id = null,
      psh_next_try_at = p_now + interval '15 minutes'
    where p.psh_id = any (v_ids);

  perform private.forget_phones(array(
    select p.psh_push_token from private.push p
    where p.psh_id = any (v_ids)
      and v_data -> p.psh_ticket_id #>> '{details,error}' = 'DeviceNotRegistered'
  ));
end;
$$;

create function private.read_push_answers(p_now timestamptz) returns void
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_answer record;
begin
  for v_answer in
    select r.id, r.status_code, r.content from net._http_response r
    where r.id in (
      select p.psh_request_id from private.push p where p.psh_status = 'SENDING'
    )
  loop
    perform private.apply_push_answer(
      v_answer.id, v_answer.status_code, v_answer.content, p_now
    );
  end loop;

  for v_answer in
    select r.id, r.status_code, r.content from net._http_response r
    where r.id in (
      select p.psh_receipt_request_id from private.push p where p.psh_status = 'ACCEPTED'
    )
  loop
    perform private.apply_push_receipts(
      v_answer.id, v_answer.status_code, v_answer.content, p_now
    );
  end loop;

  -- No answer in time counts as a failed attempt.
  perform private.retry_pushes(array(
    select p.psh_id from private.push p
    where p.psh_status = 'SENDING' and p.psh_next_try_at <= p_now
    for update skip locked
  ));
end;
$$;

-- ---------------------------------------------------------------------------
-- Cleaning up
-- ---------------------------------------------------------------------------

-- The app renews its phone at each launch: after 90 days, it was removed or forgotten.
-- pg_cron never empties its own log, and the jobs below add thousands of lines a day. The
-- lines of every job go: they only serve to look into a recent failure.
create function private.purge_notifications(p_now timestamptz) returns void
language sql
volatile
set search_path = ''
as $$
  delete from private.push p
    where p.psh_id in (
      select o.psh_id from private.push o
      where o.psh_created_at < p_now - interval '7 days'
      for update skip locked
    );

  select private.forget_phones(array(
    select p.phn_push_token from private.phone p
    where p.phn_renewed_at < p_now - interval '90 days'
  ));

  delete from private.month_notice n where n.mtn_day < (p_now - interval '90 days')::date;

  delete from cron.job_run_details d where d.end_time < p_now - interval '7 days';
$$;

-- ---------------------------------------------------------------------------
-- Privileges
-- ---------------------------------------------------------------------------

-- Supabase grants execute on every new function: the app does not call these ones.
revoke all on function
  private.is_push_token(text),
  private.note_trip_change(),
  private.note_transfer_change(),
  private.french_month(date),
  private.french_day(date),
  private.describe_new_time(text, time, time),
  private.group_suffix(uuid, uuid),
  private.month_push_title(text, date),
  private.month_push_body(text, date, int),
  private.hold_phones(uuid[]),
  private.is_trip_notice_ready(timestamptz, timestamptz, timestamptz, timestamp, date),
  private.prepare_trip_pushes(timestamptz),
  private.is_money_time(timestamp, time),
  private.find_active_user(uuid),
  private.is_transfer_still(uuid, text),
  private.prepare_transfer_pushes(timestamptz),
  private.list_month_debtors(uuid, date, text),
  private.prepare_month_pushes(timestamptz),
  private.is_push_current(private.PUSH),
  private.push_subject(private.PUSH),
  private.to_expo_message(private.PUSH),
  private.hold_due_pushes(boolean, timestamptz),
  private.post_pushes(bigint[], timestamptz),
  private.send_pushes(timestamptz),
  private.read_expo_data(int, text),
  private.retry_pushes(bigint[]),
  private.forget_phones(text[]),
  private.apply_push_answer(bigint, int, text, timestamptz),
  private.request_push_receipts(timestamptz),
  private.apply_push_receipts(bigint, int, text, timestamptz),
  private.read_push_answers(timestamptz),
  private.purge_notifications(timestamptz)
  from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Every minute, and every night
-- ---------------------------------------------------------------------------

-- Separate jobs, so that an error in one does not stop the others. The statements of one
-- job share a transaction: an error in one undoes those before it, and all of them start
-- again a minute later. Nothing is sent twice for it, since pg_net only sends what is
-- committed.
select cron.schedule(
  'prepare-trip-pushes', '* * * * *', $$ select private.prepare_trip_pushes(now()) $$
);
select cron.schedule(
  'prepare-money-pushes', '* * * * *',
  $$
    select private.prepare_transfer_pushes(now());
    select private.prepare_month_pushes(now());
  $$
);
-- Answers first: an attempt that failed can leave again in the same run.
select cron.schedule(
  'send-pushes', '* * * * *',
  $$
    select private.read_push_answers(now());
    select private.request_push_receipts(now());
    select private.send_pushes(now());
  $$
);
-- pg_cron counts in UTC: at night in Paris, in summer and in winter.
select cron.schedule(
  'purge-notifications', '20 2 * * *', $$ select private.purge_notifications(now()) $$
);
