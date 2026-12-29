-- The phones of an account: who may register or remove one, what happens to the messages of a
-- phone that changes hands, the limit of ten, what clients cannot reach, and what goes with a
-- deleted account or an erased group.
begin;
create extension if not exists pgtap with schema extensions;

select plan(33);

-- ---------------------------------------------------------------------------
-- Fixtures, inserted as the table owner
-- ---------------------------------------------------------------------------

-- Emma belongs to no group. Nobody has an account any more in the group Z.
insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'alice@exemple.fr'),
  ('22222222-2222-2222-2222-222222222222', 'bob@exemple.fr'),
  ('33333333-3333-3333-3333-333333333333', 'chloe@exemple.fr'),
  ('55555555-5555-5555-5555-555555555555', 'emma@exemple.fr');

insert into carpool_group (cpg_id, cpg_name, cpg_time_zone, cpg_created_at) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'Groupe A', 'Europe/Paris', '2025-09-01 08:00+00'),
  ('99999999-0000-0000-0000-000000000001', 'Groupe Z', 'Europe/Paris', '2025-09-01 08:00+00');

insert into member (mbr_id, mbr_group_id, mbr_user_id, mbr_role, mbr_joined_at, mbr_left_at) values
  ('a0000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'ADMIN', '2025-09-01', null),
  ('a0000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'MEMBER', '2025-09-01', null),
  ('90000000-0000-0000-0000-000000000001', '99999999-0000-0000-0000-000000000001', null, 'ADMIN', '2025-09-01', '2025-12-20'),
  ('90000000-0000-0000-0000-000000000002', '99999999-0000-0000-0000-000000000001', null, 'MEMBER', '2025-09-01', '2025-12-20');

insert into trip (trp_id, trp_group_id, trp_driver_id, trp_date, trp_price_cents, trp_seats, trp_departure_time, trp_return_time) values
  ('f0000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', '2025-12-10', 800, 3, '08:00', '18:00'),
  ('f0000000-0000-0000-0000-000000000009', '99999999-0000-0000-0000-000000000001', '90000000-0000-0000-0000-000000000001', '2025-12-10', 800, 3, '08:00', '18:00');

insert into month_closing (mcl_group_id, mcl_month) values
  ('99999999-0000-0000-0000-000000000001', '2025-11-01');

insert into transfer (trf_id, trf_group_id, trf_month, trf_debtor_id, trf_creditor_id, trf_amount_cents) values
  ('e1000000-0000-0000-0000-000000000009', '99999999-0000-0000-0000-000000000001', '2025-11-01', '90000000-0000-0000-0000-000000000001', '90000000-0000-0000-0000-000000000002', 500);

-- What the tests read, as the table owner: a phone by what its address holds in brackets.
create temporary view phone_row as
  select substring(p.phn_push_token from '\[(.+)\]') as name, u.email::text as owner,
      p.phn_platform as platform, p.phn_renewed_at as renewed_at
    from private.phone p
    join auth.users u on u.id = p.phn_user_id;
create temporary view push_row as
  select p.psh_id as id, substring(p.psh_push_token from '\[(.+)\]') as phone,
      p.psh_status as status
    from private.push p;

-- ---------------------------------------------------------------------------
-- Registering, then renewing
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claim.sub to '11111111-1111-1111-1111-111111111111';
set local request.jwt.claims to '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select lives_ok(
  $$ select public.register_phone('ExponentPushToken[shared]', 'ios') $$,
  'a signed-in person registers a phone'
);

select lives_ok(
  $$ select public.register_phone('ExpoPushToken[tablet_2-B]', 'android') $$,
  'the short form of an address is accepted, on a second phone'
);

reset role;

select results_eq(
  $$ select name, owner, platform from phone_row order by name $$,
  $$
    values
      ('shared', 'alice@exemple.fr', 'ios'),
      ('tablet_2-B', 'alice@exemple.fr', 'android')
  $$,
  'each phone belongs to the account that registered it'
);

update private.phone set phn_renewed_at = now() - interval '10 days';

-- One message in each state on the shared phone, and one on the tablet.
insert into private.push (psh_push_token, psh_group_id, psh_trip_id, psh_kind, psh_title, psh_body, psh_data, psh_status, psh_next_try_at, psh_created_at)
  select m.push_token, 'aaaaaaaa-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000001',
      'CANCELLED', 'Titre', 'Texte', '{}', m.status, now(), now()
    from (
      values
        (1, 'ExponentPushToken[shared]', 'WAITING'),
        (2, 'ExponentPushToken[shared]', 'SENDING'),
        (3, 'ExponentPushToken[shared]', 'ACCEPTED'),
        (4, 'ExponentPushToken[shared]', 'DELIVERED'),
        (5, 'ExponentPushToken[shared]', 'FAILED'),
        (6, 'ExpoPushToken[tablet_2-B]', 'WAITING')
    ) as m (place, push_token, status)
    order by m.place;

set local role authenticated;

select public.register_phone('ExponentPushToken[shared]', 'android');

reset role;

select results_eq(
  $$ select name, owner, platform, renewed_at >= now() from phone_row order by name $$,
  $$
    values
      ('shared', 'alice@exemple.fr', 'android', true),
      ('tablet_2-B', 'alice@exemple.fr', 'android', false)
  $$,
  'registering the same phone again renews it, and only it'
);

select is(
  (select count(*)::integer from push_row where phone = 'shared'), 5,
  'renewing a phone keeps its messages'
);

-- ---------------------------------------------------------------------------
-- Someone else signs in on the same phone
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claim.sub to '22222222-2222-2222-2222-222222222222';
set local request.jwt.claims to '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';

select public.register_phone('ExponentPushToken[shared]', 'android');

reset role;

select results_eq(
  $$ select name, owner from phone_row order by name $$,
  $$ values ('shared', 'bob@exemple.fr'), ('tablet_2-B', 'alice@exemple.fr') $$,
  'a phone belongs to the last account that used it'
);

select results_eq(
  $$ select phone, status from push_row order by id $$,
  $$ values ('shared', 'DELIVERED'), ('shared', 'FAILED'), ('tablet_2-B', 'WAITING') $$,
  'the messages not delivered yet are erased from this phone, and from no other'
);

-- ---------------------------------------------------------------------------
-- What is refused
-- ---------------------------------------------------------------------------
set local role authenticated;

select throws_ok(
  $$ select public.register_phone('bonjour', 'ios') $$,
  'P0001', 'PUSH_TOKEN_INVALID',
  'an address that is not one of Expo is refused'
);

select throws_ok(
  $$ select public.register_phone('x ExponentPushToken[abc] y', 'ios') $$,
  'P0001', 'PUSH_TOKEN_INVALID',
  'nothing may surround the address'
);

select throws_ok(
  $$ select public.register_phone('ExponentPushToken[' || repeat('a', 101) || ']', 'ios') $$,
  'P0001', 'PUSH_TOKEN_INVALID',
  'an address longer than 100 characters is refused'
);

select throws_ok(
  $$ select public.register_phone(null, 'ios') $$,
  'P0001', 'PUSH_TOKEN_INVALID',
  'a missing address is refused'
);

select throws_ok(
  $$ select public.register_phone('ExponentPushToken[abc]', 'web') $$,
  'P0001', 'PLATFORM_INVALID',
  'only ios and android are known'
);

select throws_ok(
  $$ select public.register_phone('ExponentPushToken[abc]', null) $$,
  'P0001', 'PLATFORM_INVALID',
  'a missing platform is refused'
);

set local request.jwt.claim.sub to '';
set local request.jwt.claims to '';

select throws_ok(
  $$ select public.register_phone('ExponentPushToken[abc]', 'ios') $$,
  'P0001', 'NOT_AUTHENTICATED',
  'registering needs a session'
);

set local request.jwt.claim.sub to '12345678-1234-1234-1234-123456789012';
set local request.jwt.claims to '{"sub":"12345678-1234-1234-1234-123456789012","role":"authenticated"}';

select throws_ok(
  $$ select public.register_phone('ExponentPushToken[abc]', 'ios') $$,
  'P0001', 'NOT_AUTHENTICATED',
  'the session of a deleted account registers nothing'
);

-- ---------------------------------------------------------------------------
-- Removing a phone, with or without a session
-- ---------------------------------------------------------------------------
set local request.jwt.claim.sub to '';
set local request.jwt.claims to '';
set local role anon;

select throws_ok(
  $$ select public.register_phone('ExponentPushToken[abc]', 'ios') $$,
  '42501', null,
  'an anonymous client does not register a phone'
);

select lives_ok(
  $$ select public.unregister_phone('ExponentPushToken[shared]') $$,
  'an anonymous client removes a phone, by its address'
);

select lives_ok(
  $$ select public.unregister_phone('ExponentPushToken[nobody]') $$,
  'an unknown address gives no error, and so tells nothing'
);

reset role;

select results_eq(
  $$ select name from phone_row $$,
  $$ values ('tablet_2-B') $$,
  'the phone is gone, and the others stay'
);

select results_eq(
  $$ select phone, status from push_row $$,
  $$ values ('tablet_2-B', 'WAITING') $$,
  'the messages of a removed phone go with it'
);

set local role authenticated;
set local request.jwt.claim.sub to '11111111-1111-1111-1111-111111111111';
set local request.jwt.claims to '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select public.unregister_phone('ExpoPushToken[tablet_2-B]');

reset role;

select is_empty(
  $$ select name from phone_row $$,
  'a signed-in person removes a phone'
);

-- ---------------------------------------------------------------------------
-- Ten phones at most
-- ---------------------------------------------------------------------------

-- Chloé's phone n was renewed n days ago. Bob's only one is older than all of them.
insert into private.phone (phn_push_token, phn_user_id, phn_platform, phn_renewed_at)
  select format('ExponentPushToken[chloe-%s]', lpad(n::text, 2, '0')),
      '33333333-3333-3333-3333-333333333333', 'android', now() - n * interval '1 day'
    from generate_series(1, 10) as n;
insert into private.phone (phn_push_token, phn_user_id, phn_platform, phn_renewed_at) values
  ('ExponentPushToken[bob]', '22222222-2222-2222-2222-222222222222', 'android', now() - interval '30 days');

set local role authenticated;
set local request.jwt.claim.sub to '33333333-3333-3333-3333-333333333333';
set local request.jwt.claims to '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';

select public.register_phone('ExponentPushToken[chloe-10]', 'android');

reset role;

select is(
  (select count(*)::integer from phone_row where owner = 'chloe@exemple.fr'), 10,
  'an account keeps ten phones, and renewing one of them removes none'
);

set local role authenticated;

select public.register_phone('ExponentPushToken[chloe-11]', 'ios');

reset role;

select results_eq(
  $$ select name from phone_row order by renewed_at desc $$,
  $$
    values
      ('chloe-11'), ('chloe-10'), ('chloe-01'), ('chloe-02'), ('chloe-03'), ('chloe-04'),
      ('chloe-05'), ('chloe-06'), ('chloe-07'), ('chloe-08'), ('bob')
  $$,
  'one phone too many removes the least recently renewed of this account only'
);

-- ---------------------------------------------------------------------------
-- What clients cannot reach
-- ---------------------------------------------------------------------------
select is_empty(
  $$
    select r.role_name, t.table_name
      from (values ('anon'), ('authenticated')) as r (role_name)
      cross join (
        values
          ('private.phone'), ('private.trip_notice'), ('private.transfer_notice'),
          ('private.month_notice'), ('private.push')
      ) as t (table_name)
      where has_table_privilege(r.role_name, t.table_name, 'select, insert, update, delete')
  $$,
  'no client has a right on the tables of the notifications'
);

select is(
  (
    select count(*)::integer
      from pg_proc p
      where p.pronamespace = 'private'::regnamespace
        and p.proname::text = any (array[
          'is_push_token', 'note_trip_change', 'note_transfer_change', 'french_month',
          'french_day', 'describe_new_time', 'group_suffix', 'month_push_title',
          'month_push_body', 'hold_phones', 'is_trip_notice_ready', 'prepare_trip_pushes',
          'is_money_time', 'find_active_user', 'is_transfer_still', 'prepare_transfer_pushes',
          'list_month_debtors', 'prepare_month_pushes', 'is_push_current', 'push_subject',
          'to_expo_message', 'hold_due_pushes', 'post_pushes', 'send_pushes', 'read_expo_data',
          'retry_pushes', 'forget_phones', 'apply_push_answer', 'request_push_receipts',
          'apply_push_receipts', 'read_push_answers', 'purge_notifications'
        ])
        and not has_function_privilege('anon', p.oid, 'execute')
        and not has_function_privilege('authenticated', p.oid, 'execute')
  ),
  32,
  'the 32 functions behind the notifications are closed to clients'
);

set local role authenticated;

select throws_ok(
  $$ select 1 from private.phone $$,
  '42501', null,
  'a member does not read the phones'
);

select throws_ok(
  $$ select 1 from private.push $$,
  '42501', null,
  'a member does not read the messages'
);

select throws_ok(
  $$ select private.send_pushes(now()) $$,
  '42501', null,
  'a member does not send the messages'
);

set local role anon;

select throws_ok(
  $$ select 1 from private.phone $$,
  '42501', null,
  'an anonymous client does not read the phones'
);

reset role;

-- ---------------------------------------------------------------------------
-- An account deleted, then a group erased
-- ---------------------------------------------------------------------------
insert into private.phone (phn_push_token, phn_user_id, phn_platform, phn_renewed_at) values
  ('ExponentPushToken[emma]', '55555555-5555-5555-5555-555555555555', 'ios', now());

-- Emma's message is about the group A, which stays. Bob's are about the group Z.
insert into private.push (psh_push_token, psh_group_id, psh_trip_id, psh_transfer_id, psh_month, psh_kind, psh_title, psh_body, psh_data, psh_next_try_at, psh_created_at) values
  ('ExponentPushToken[emma]', 'aaaaaaaa-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000001', null, null, 'CANCELLED', 'Titre', 'Texte', '{}', now(), now()),
  ('ExponentPushToken[bob]', '99999999-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000009', null, null, 'CANCELLED', 'Titre', 'Texte', '{}', now(), now()),
  ('ExponentPushToken[bob]', '99999999-0000-0000-0000-000000000001', null, 'e1000000-0000-0000-0000-000000000009', null, 'REFUSED', 'Titre', 'Texte', '{}', now(), now()),
  ('ExponentPushToken[bob]', '99999999-0000-0000-0000-000000000001', null, null, '2025-11-01', 'CLOSED', 'Titre', 'Texte', '{}', now(), now());

insert into private.trip_notice (trn_trip_id, trn_kind, trn_changed_at) values
  ('f0000000-0000-0000-0000-000000000009', 'CANCELLED', now());
insert into private.transfer_notice (tfn_transfer_id, tfn_kind, tfn_changed_at) values
  ('e1000000-0000-0000-0000-000000000009', 'REFUSED', now());
insert into private.month_notice (mtn_group_id, mtn_month, mtn_day, mtn_kind) values
  ('99999999-0000-0000-0000-000000000001', '2025-11-01', '2025-12-01', 'CLOSED');

-- How many rows speak of the group Z, table by table.
create temporary view group_z_row as
  select r.table_name, count(*)::integer as row_count
    from (
      select 'MONTH_NOTICE' as table_name from private.month_notice
        where mtn_group_id = '99999999-0000-0000-0000-000000000001'
      union all select 'PUSH' from private.push
        where psh_group_id = '99999999-0000-0000-0000-000000000001'
      union all select 'TRANSFER_NOTICE' from private.transfer_notice
        where tfn_transfer_id = 'e1000000-0000-0000-0000-000000000009'
      union all select 'TRIP_NOTICE' from private.trip_notice
        where trn_trip_id = 'f0000000-0000-0000-0000-000000000009'
    ) as r
    group by r.table_name;

delete from auth.users where id = '55555555-5555-5555-5555-555555555555';

select is_empty(
  $$
    select phn_push_token from private.phone where phn_push_token = 'ExponentPushToken[emma]'
    union all
    select psh_push_token from private.push where psh_push_token = 'ExponentPushToken[emma]'
  $$,
  'a deleted account leaves neither its phones nor their messages'
);

select results_eq(
  $$ select table_name, row_count from group_z_row order by table_name $$,
  $$ values ('MONTH_NOTICE', 1), ('PUSH', 3), ('TRANSFER_NOTICE', 1), ('TRIP_NOTICE', 1) $$,
  'a group has notices and messages before it is erased'
);

select private.erase_group('99999999-0000-0000-0000-000000000001');

select is_empty(
  $$ select table_name from group_z_row $$,
  'an erased group leaves neither notices nor messages'
);

select results_eq(
  $$ select name from phone_row where owner = 'bob@exemple.fr' $$,
  $$ values ('bob') $$,
  'the phone of someone else outlives the group'
);

select * from finish();
rollback;
