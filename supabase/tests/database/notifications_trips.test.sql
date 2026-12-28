-- Messages about trips: what is worth one, who gets it, in which words, and when it is
-- prepared.
begin;
create extension if not exists pgtap with schema extensions;

select plan(53);

-- The trips are in 2037, so that they are still to come whenever the tests run, and the
-- preparation is told what time it is. 8 January 2037 is a Thursday, and Paris is at UTC+1.

-- ---------------------------------------------------------------------------
-- Fixtures, inserted as the table owner
-- ---------------------------------------------------------------------------

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'lea@exemple.fr'),
  ('22222222-2222-2222-2222-222222222222', 'bob@exemple.fr'),
  ('33333333-3333-3333-3333-333333333333', 'chloe@exemple.fr'),
  ('44444444-4444-4444-4444-444444444444', 'david@exemple.fr'),
  ('55555555-5555-5555-5555-555555555555', 'emma@exemple.fr'),
  ('66666666-6666-6666-6666-666666666666', 'farid@exemple.fr');

insert into profile (prf_user_id, prf_first_name) values
  ('11111111-1111-1111-1111-111111111111', 'Léa'),
  ('22222222-2222-2222-2222-222222222222', 'Bob'),
  ('33333333-3333-3333-3333-333333333333', 'Chloé'),
  ('44444444-4444-4444-4444-444444444444', 'David'),
  ('55555555-5555-5555-5555-555555555555', 'Emma'),
  ('66666666-6666-6666-6666-666666666666', 'Farid');

-- Bob has two phones, David has none.
insert into private.phone (phn_push_token, phn_user_id, phn_platform, phn_renewed_at) values
  ('ExponentPushToken[lea]', '11111111-1111-1111-1111-111111111111', 'android', now()),
  ('ExponentPushToken[bob-1]', '22222222-2222-2222-2222-222222222222', 'android', now()),
  ('ExponentPushToken[bob-2]', '22222222-2222-2222-2222-222222222222', 'ios', now()),
  ('ExponentPushToken[chloe]', '33333333-3333-3333-3333-333333333333', 'android', now()),
  ('ExponentPushToken[emma]', '55555555-5555-5555-5555-555555555555', 'android', now()),
  ('ExponentPushToken[farid]', '66666666-6666-6666-6666-666666666666', 'android', now());

-- B is in Nouméa, 10 hours ahead of Paris in January.
insert into carpool_group (cpg_id, cpg_name, cpg_time_zone) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'Groupe A', 'Europe/Paris'),
  ('bbbbbbbb-0000-0000-0000-000000000001', 'Groupe B', 'Pacific/Noumea');

-- Léa left A and came back: member 11, then member 1. Member 7 has no account any more.
insert into member (mbr_id, mbr_group_id, mbr_user_id, mbr_role, mbr_joined_at, mbr_left_at) values
  ('a0000000-0000-0000-0000-000000000011', 'aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'MEMBER', '2025-09-01', '2025-11-01'),
  ('a0000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'ADMIN', '2025-11-10', null),
  ('a0000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'MEMBER', '2025-09-01', null),
  ('a0000000-0000-0000-0000-000000000003', 'aaaaaaaa-0000-0000-0000-000000000001', '33333333-3333-3333-3333-333333333333', 'MEMBER', '2025-09-01', null),
  ('a0000000-0000-0000-0000-000000000004', 'aaaaaaaa-0000-0000-0000-000000000001', '44444444-4444-4444-4444-444444444444', 'MEMBER', '2025-09-01', null),
  ('a0000000-0000-0000-0000-000000000005', 'aaaaaaaa-0000-0000-0000-000000000001', '55555555-5555-5555-5555-555555555555', 'MEMBER', '2025-09-01', null),
  ('a0000000-0000-0000-0000-000000000006', 'aaaaaaaa-0000-0000-0000-000000000001', '66666666-6666-6666-6666-666666666666', 'MEMBER', '2025-09-01', null),
  ('a0000000-0000-0000-0000-000000000007', 'aaaaaaaa-0000-0000-0000-000000000001', null, 'MEMBER', '2025-09-01', '2025-12-01'),
  ('b0000000-0000-0000-0000-000000000003', 'bbbbbbbb-0000-0000-0000-000000000001', '33333333-3333-3333-3333-333333333333', 'ADMIN', '2025-09-01', null),
  ('b0000000-0000-0000-0000-000000000002', 'bbbbbbbb-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'MEMBER', '2025-09-01', null);

-- One trip per case. Léa drives those of A, but for 19 (member 7) and 20 (Farid); she
-- offered 2 during her first stay. 8 is long past, and was neither validated nor cancelled.
-- Chloé drives 21, in B.
insert into trip (trp_id, trp_group_id, trp_driver_id, trp_date, trp_price_cents, trp_seats, trp_departure_time, trp_return_time) values
  ('f0000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', '2037-01-08', 800, 4, '08:05', '17:30'),
  ('f0000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000011', '2037-01-09', 800, 4, '08:05', '17:30'),
  ('f0000000-0000-0000-0000-000000000003', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', '2037-02-01', 800, 4, '08:05', '17:30'),
  ('f0000000-0000-0000-0000-000000000004', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', '2037-01-12', 800, 4, '08:05', '17:30'),
  ('f0000000-0000-0000-0000-000000000005', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', '2037-01-13', 800, 4, '08:05', '17:30'),
  ('f0000000-0000-0000-0000-000000000006', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', '2037-01-14', 800, 4, '08:05', '17:30'),
  ('f0000000-0000-0000-0000-000000000007', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', '2037-01-15', 800, 4, '08:05', '17:30'),
  ('f0000000-0000-0000-0000-000000000008', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', '2025-12-15', 800, 4, '08:05', '17:30'),
  ('f0000000-0000-0000-0000-000000000009', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', '2037-01-16', 800, 4, '08:05', '17:30'),
  ('f0000000-0000-0000-0000-000000000010', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', '2037-01-19', 800, 4, '08:05', '17:30'),
  ('f0000000-0000-0000-0000-000000000011', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', '2037-01-21', 800, 4, '08:05', '17:30'),
  ('f0000000-0000-0000-0000-000000000012', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', '2037-01-22', 800, 4, '10:00', '17:30'),
  ('f0000000-0000-0000-0000-000000000013', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', '2037-01-23', 800, 4, '08:05', '17:30'),
  ('f0000000-0000-0000-0000-000000000014', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', '2037-01-26', 800, 4, '08:05', '17:30'),
  ('f0000000-0000-0000-0000-000000000015', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', '2037-01-27', 800, 4, '08:05', '17:30'),
  ('f0000000-0000-0000-0000-000000000016', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', '2037-01-28', 800, 4, '08:05', '17:30'),
  ('f0000000-0000-0000-0000-000000000017', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', '2037-01-29', 800, 4, '08:05', '17:30'),
  ('f0000000-0000-0000-0000-000000000018', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', '2037-01-30', 800, 4, '08:05', '17:30'),
  ('f0000000-0000-0000-0000-000000000019', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000007', '2037-02-02', 800, 4, '08:05', '17:30'),
  ('f0000000-0000-0000-0000-000000000020', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000006', '2037-02-03', 800, 4, '08:05', '17:30'),
  ('f0000000-0000-0000-0000-000000000021', 'bbbbbbbb-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000003', '2037-01-08', 800, 4, '08:05', '17:30'),
  ('f0000000-0000-0000-0000-000000000022', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', '2037-02-05', 800, 4, '08:05', '17:30'),
  ('f0000000-0000-0000-0000-000000000023', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', '2037-02-06', 800, 4, '08:05', '17:30'),
  ('f0000000-0000-0000-0000-000000000024', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', '2037-02-09', 800, 4, '08:05', '17:30'),
  ('f0000000-0000-0000-0000-000000000025', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', '2037-02-10', 800, 4, '08:05', '17:30'),
  ('f0000000-0000-0000-0000-000000000026', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', '2037-01-01', 800, 4, '08:05', '17:30'),
  ('f0000000-0000-0000-0000-000000000027', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', '2037-02-11', 800, 4, '08:05', '17:30'),
  ('f0000000-0000-0000-0000-000000000028', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', '2037-02-12', 800, 4, '08:05', '17:30');

-- Everyone took their seat long ago: Chloé in every trip of A but 4 and 22, with
-- Bob and David in 1, Emma in 9 and 10, David in 20, and David alone in 22. In 2, Léa's
-- second stay rides in the car her first stay drives.
insert into trip_member (tmb_trip_id, tmb_group_id, tmb_member_id, tmb_joined_at)
  select t.trp_id, t.trp_group_id, 'a0000000-0000-0000-0000-000000000003', '2025-12-01 08:00+01'
    from trip t
    where t.trp_group_id = 'aaaaaaaa-0000-0000-0000-000000000001'
      and t.trp_id not in ('f0000000-0000-0000-0000-000000000004', 'f0000000-0000-0000-0000-000000000022');
insert into trip_member (tmb_trip_id, tmb_group_id, tmb_member_id, tmb_joined_at) values
  ('f0000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', '2025-12-01 08:00+01'),
  ('f0000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000004', '2025-12-01 08:00+01'),
  ('f0000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', '2025-12-01 08:00+01'),
  ('f0000000-0000-0000-0000-000000000009', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000005', '2025-12-01 08:00+01'),
  ('f0000000-0000-0000-0000-000000000010', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000005', '2025-12-01 08:00+01'),
  ('f0000000-0000-0000-0000-000000000020', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000004', '2025-12-01 08:00+01'),
  ('f0000000-0000-0000-0000-000000000021', 'bbbbbbbb-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000002', '2025-12-01 08:00+01'),
  ('f0000000-0000-0000-0000-000000000022', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000004', '2025-12-01 08:00+01');

-- Read as the table owner: the changes not announced yet, and the messages prepared. A
-- trip goes by the end of its id, a phone by what its address holds.
create temporary view notice as
  select right(trn_trip_id::text, 2) as trip, trn_kind as kind,
      trn_old_departure_time as old_departure_time, trn_old_return_time as old_return_time,
      trn_changed_at as changed_at
    from private.trip_notice
    where trn_trip_id::text like 'f0000000-%';
create temporary view message as
  select psh_id as id, right(psh_trip_id::text, 2) as trip,
      substring(psh_push_token from '\[(.*)\]') as phone, psh_kind as kind, psh_title as title,
      psh_body as body, psh_data as data, psh_status as status,
      psh_next_try_at as next_try_at, psh_expires_at as expires_at
    from private.push
    where psh_trip_id::text like 'f0000000-%';

-- ---------------------------------------------------------------------------
-- Privileges
-- ---------------------------------------------------------------------------
select ok(
  not has_function_privilege('authenticated', 'private.prepare_trip_pushes(timestamptz)', 'execute')
    and not has_table_privilege('authenticated', 'private.trip_notice', 'select')
    and not has_table_privilege('authenticated', 'private.push', 'select'),
  'a signed-in user neither prepares messages nor reads the queue'
);

-- ---------------------------------------------------------------------------
-- What is worth a message
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claim.sub to '11111111-1111-1111-1111-111111111111';
set local request.jwt.claims to '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select public.update_trip('f0000000-0000-0000-0000-000000000001', 800, 4, '08:05', '17:30');
reset role;

select is_empty(
  $$ select trip from notice $$,
  'saving a trip without changing anything says nothing'
);

set local role authenticated;
select public.update_trip('f0000000-0000-0000-0000-000000000001', 800, 3, '08:05', '17:30');
reset role;

select is_empty(
  $$ select trip from notice $$,
  'other seats say nothing'
);

set local role authenticated;
select public.update_trip('f0000000-0000-0000-0000-000000000004', 900, 4, '08:05', '17:30');
reset role;

select is_empty(
  $$ select trip from notice $$,
  'another price says nothing'
);

set local role authenticated;
select public.update_trip('f0000000-0000-0000-0000-000000000001', 800, 3, '08:15', '17:30');
reset role;
select private.prepare_trip_pushes('2037-01-05 10:00+01');

select results_eq(
  $$ select phone, title, body from message where trip = '01' order by phone $$,
  $$
    values
      ('bob-1', 'Nouvel horaire pour jeudi 8 janvier', 'Voiture de Léa : départ à 08:15 au lieu de 08:05.'),
      ('bob-2', 'Nouvel horaire pour jeudi 8 janvier', 'Voiture de Léa : départ à 08:15 au lieu de 08:05.'),
      ('chloe', 'Nouvel horaire pour jeudi 8 janvier', 'Voiture de Léa : départ à 08:15 au lieu de 08:05.')
  $$,
  'a new departure is told once on each phone of each passenger'
);
select results_eq(
  $$ select distinct kind, status, data, next_try_at, expires_at from message where trip = '01' $$,
  $$
    values (
      'TIMES_CHANGED', 'WAITING',
      '{"screen": "DAY", "groupId": "aaaaaaaa-0000-0000-0000-000000000001", "date": "2037-01-08"}'::jsonb,
      '2037-01-05 10:00+01'::timestamptz, '2037-01-08 08:45+01'::timestamptz
    )
  $$,
  'the message opens the day of the trip, leaves at once and holds until 30 minutes after the departure'
);
select is_empty(
  $$ select trip from notice $$,
  'a change is announced once'
);

update trip set trp_return_time = '17:45' where trp_id = 'f0000000-0000-0000-0000-000000000002';
select private.prepare_trip_pushes('2037-01-05 10:00+01');

select results_eq(
  $$ select phone, title, body from message where trip = '02' $$,
  $$
    values ('chloe', 'Nouvel horaire pour vendredi 9 janvier', 'Voiture de Léa : retour à 17:45 au lieu de 17:30.')
  $$,
  'a new return names the return only, and a driver who left and came back is not told, even aboard'
);

update trip set trp_departure_time = '08:15', trp_return_time = '17:45'
  where trp_id = 'f0000000-0000-0000-0000-000000000003';
select private.prepare_trip_pushes('2037-01-05 10:00+01');

select results_eq(
  $$ select phone, title, body from message where trip = '03' $$,
  $$
    values (
      'chloe', 'Nouvel horaire pour dimanche 1er février',
      'Voiture de Léa : départ à 08:15 au lieu de 08:05, retour à 17:45 au lieu de 17:30.'
    )
  $$,
  'both times are named when both moved, and the first of a month is written « 1er »'
);

-- ---------------------------------------------------------------------------
-- Several changes in a row
-- ---------------------------------------------------------------------------
update trip set trp_departure_time = '08:15', trp_return_time = '17:45'
  where trp_id = 'f0000000-0000-0000-0000-000000000005';
update trip set trp_departure_time = '08:05' where trp_id = 'f0000000-0000-0000-0000-000000000005';
update trip set trp_return_time = '17:30' where trp_id = 'f0000000-0000-0000-0000-000000000005';

select is_empty(
  $$ select trip from notice $$,
  'a trip put back to the times everyone knows says nothing'
);

update trip set trp_departure_time = '08:15', trp_return_time = '17:45'
  where trp_id = 'f0000000-0000-0000-0000-000000000006';
update private.trip_notice set trn_changed_at = '2026-01-01 10:00+01'
  where trn_trip_id = 'f0000000-0000-0000-0000-000000000006';
update trip set trp_departure_time = '08:30', trp_return_time = '17:30'
  where trp_id = 'f0000000-0000-0000-0000-000000000006';

-- The notice holds the clock, which is past the start of this transaction.
select results_eq(
  $$ select old_departure_time, old_return_time, changed_at >= now() from notice where trip = '06' $$,
  $$ values ('08:05'::time, '17:30'::time, true) $$,
  'a second change keeps the times known before the first one, and starts the wait again'
);

select private.prepare_trip_pushes('2037-01-05 10:00+01');

select results_eq(
  $$ select phone, body from message where trip = '06' $$,
  $$ values ('chloe', 'Voiture de Léa : départ à 08:30 au lieu de 08:05.') $$,
  'two changes make one message, which leaves out the time that came back'
);

-- The first message is on its way to Chloé, and still waits for Bob.
update private.push set psh_status = 'SENDING'
  where psh_trip_id = 'f0000000-0000-0000-0000-000000000001'
    and psh_push_token = 'ExponentPushToken[chloe]';
update trip set trp_departure_time = '08:30' where trp_id = 'f0000000-0000-0000-0000-000000000001';
select private.prepare_trip_pushes('2037-01-05 10:10+01');

select results_eq(
  $$ select phone, status, body from message where trip = '01' order by phone, id $$,
  $$
    values
      ('bob-1', 'WAITING', 'Voiture de Léa : départ à 08:30 au lieu de 08:05.'),
      ('bob-2', 'WAITING', 'Voiture de Léa : départ à 08:30 au lieu de 08:05.'),
      ('chloe', 'SENDING', 'Voiture de Léa : départ à 08:15 au lieu de 08:05.'),
      ('chloe', 'WAITING', 'Voiture de Léa : départ à 08:30 au lieu de 08:05.')
  $$,
  'a new message replaces the one that did not leave, starts from its old time, and leaves alone the one in flight'
);

-- The departure, then the return, while the first message has not left yet.
update trip set trp_departure_time = '08:15' where trp_id = 'f0000000-0000-0000-0000-000000000023';
select private.prepare_trip_pushes('2037-01-05 10:00+01');
update trip set trp_return_time = '17:45' where trp_id = 'f0000000-0000-0000-0000-000000000023';
select private.prepare_trip_pushes('2037-01-05 10:10+01');

select results_eq(
  $$ select phone, body from message where trip = '23' $$,
  $$
    values (
      'chloe',
      'Voiture de Léa : départ à 08:15 au lieu de 08:05, retour à 17:45 au lieu de 17:30.'
    )
  $$,
  'the message that replaces another one also tells the change that did not leave'
);

update trip set trp_departure_time = '08:05' where trp_id = 'f0000000-0000-0000-0000-000000000023';
select private.prepare_trip_pushes('2037-01-05 10:20+01');

select results_eq(
  $$ select phone, body from message where trip = '23' $$,
  $$
    values (
      'chloe',
      'Voiture de Léa : départ à 08:05 au lieu de 08:15, retour à 17:45 au lieu de 17:30.'
    )
  $$,
  'a time back to the first one is told against the one in between, which may have been read'
);

-- The departure, then the return, while the first message is in flight and may still fail.
update trip set trp_departure_time = '08:15' where trp_id = 'f0000000-0000-0000-0000-000000000027';
select private.prepare_trip_pushes('2037-01-05 10:00+01');
update private.push set psh_status = 'SENDING'
  where psh_trip_id = 'f0000000-0000-0000-0000-000000000027';
update trip set trp_return_time = '17:45' where trp_id = 'f0000000-0000-0000-0000-000000000027';
select private.prepare_trip_pushes('2037-01-05 10:03+01');

select results_eq(
  $$ select phone, status, body from message where trip = '27' order by id $$,
  $$
    values
      ('chloe', 'SENDING', 'Voiture de Léa : départ à 08:15 au lieu de 08:05.'),
      ('chloe', 'WAITING', 'Voiture de Léa : départ à 08:15 au lieu de 08:05, retour à 17:45 au lieu de 17:30.')
  $$,
  'a message also tells the change of the one in flight, which may never arrive'
);

-- The departure comes back, then the return moves again: if the first message arrived, Chloé
-- still believes in 08:15.
update trip set trp_departure_time = '08:05' where trp_id = 'f0000000-0000-0000-0000-000000000027';
select private.prepare_trip_pushes('2037-01-05 10:06+01');
update trip set trp_return_time = '18:00' where trp_id = 'f0000000-0000-0000-0000-000000000027';
select private.prepare_trip_pushes('2037-01-05 10:09+01');

select results_eq(
  $$ select phone, body from message where trip = '27' and status = 'WAITING' $$,
  $$
    values (
      'chloe',
      'Voiture de Léa : départ à 08:05 au lieu de 08:15, retour à 18:00 au lieu de 17:30.'
    )
  $$,
  'a time that came back is told again when the message that told it did not leave'
);

-- Bob gets in between a change and its undoing: he took his seat for 08:15.
update trip set trp_departure_time = '08:15' where trp_id = 'f0000000-0000-0000-0000-000000000024';
insert into trip_member (tmb_trip_id, tmb_group_id, tmb_member_id, tmb_joined_at) values
  ('f0000000-0000-0000-0000-000000000024', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', clock_timestamp());
update trip set trp_departure_time = '08:05' where trp_id = 'f0000000-0000-0000-0000-000000000024';
select private.prepare_trip_pushes('2037-01-05 10:00+01');

select results_eq(
  $$ select phone, body from message where trip = '24' order by phone $$,
  $$
    values
      ('bob-1', 'Voiture de Léa : départ à 08:05, retour à 17:30.'),
      ('bob-2', 'Voiture de Léa : départ à 08:05, retour à 17:30.')
  $$,
  'when a change is undone, only whoever got in meanwhile is told, with the current times'
);

-- The same, but the return moves while the departure comes back.
update trip set trp_departure_time = '08:15' where trp_id = 'f0000000-0000-0000-0000-000000000028';
insert into trip_member (tmb_trip_id, tmb_group_id, tmb_member_id, tmb_joined_at) values
  ('f0000000-0000-0000-0000-000000000028', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', clock_timestamp());
update trip set trp_departure_time = '08:05', trp_return_time = '17:45'
  where trp_id = 'f0000000-0000-0000-0000-000000000028';
select private.prepare_trip_pushes('2037-01-05 10:00+01');

select results_eq(
  $$ select phone, body from message where trip = '28' order by phone $$,
  $$
    values
      ('bob-1', 'Voiture de Léa : départ à 08:05, retour à 17:45.'),
      ('bob-2', 'Voiture de Léa : départ à 08:05, retour à 17:45.'),
      ('chloe', 'Voiture de Léa : retour à 17:45 au lieu de 17:30.')
  $$,
  'whoever got in between two changes reads both current times, the others what moved for them'
);

-- That message did not leave: Bob still believes in 08:15.
update trip set trp_return_time = '18:00' where trp_id = 'f0000000-0000-0000-0000-000000000028';
select private.prepare_trip_pushes('2037-01-05 10:03+01');

select results_eq(
  $$ select phone, body from message where trip = '28' order by phone $$,
  $$
    values
      ('bob-1', 'Voiture de Léa : départ à 08:05, retour à 18:00.'),
      ('bob-2', 'Voiture de Léa : départ à 08:05, retour à 18:00.'),
      ('chloe', 'Voiture de Léa : retour à 18:00 au lieu de 17:30.')
  $$,
  'the message that replaces the one with both current times gives them again'
);

-- ---------------------------------------------------------------------------
-- Cancelled trips
-- ---------------------------------------------------------------------------
set local role authenticated;
select public.update_trip('f0000000-0000-0000-0000-000000000007', 800, 4, '08:15', '17:30');
select public.cancel_trip('f0000000-0000-0000-0000-000000000007', '{a0000000-0000-0000-0000-000000000003}');
reset role;

select results_eq(
  $$ select kind, old_departure_time, old_return_time from notice where trip = '07' $$,
  $$ values ('CANCELLED', '08:05'::time, '17:30'::time) $$,
  'a cancellation takes the place of the new time not announced yet'
);

select private.prepare_trip_pushes('2037-01-05 10:00+01');

select results_eq(
  $$ select phone, kind, title, body from message where trip = '07' $$,
  $$
    values (
      'chloe', 'CANCELLED', 'Ta voiture de jeudi 15 janvier est annulée',
      'La voiture de Léa ne part plus. Regarde les autres voitures du jour.'
    )
  $$,
  'the passengers are told that the car does not leave, and nothing of the new time'
);

-- The new times of this trip are prepared, and still wait to leave.
update trip set trp_cancelled_at = now() where trp_id = 'f0000000-0000-0000-0000-000000000023';
select private.prepare_trip_pushes('2037-01-05 10:30+01');

select results_eq(
  $$ select phone, kind, status from message where trip = '23' $$,
  $$ values ('chloe', 'CANCELLED', 'WAITING') $$,
  'a cancellation replaces the message about new times that did not leave'
);

-- A past trip does not change in the app: only the table owner can leave a notice on it.
update trip set trp_departure_time = '08:15' where trp_id = 'f0000000-0000-0000-0000-000000000008';

select results_eq(
  $$ select trip, kind from notice $$,
  $$ values ('08', 'TIMES_CHANGED') $$,
  'a change is pending on the past trip'
);

set local role authenticated;
select public.cancel_trip('f0000000-0000-0000-0000-000000000008', '{a0000000-0000-0000-0000-000000000003}');
reset role;

select ok(
  (select trp_cancelled_at is not null from trip where trp_id = 'f0000000-0000-0000-0000-000000000008'),
  'a forgotten trip is cancelled'
);
select is_empty(
  $$ select trip from notice $$,
  'cancelling a trip already past says nothing, and drops what was pending'
);

-- ---------------------------------------------------------------------------
-- The wait of two minutes, and who is still concerned at its end
-- ---------------------------------------------------------------------------

-- During the wait, Bob takes a seat and Emma gives hers back.
update trip set trp_departure_time = '08:15' where trp_id = 'f0000000-0000-0000-0000-000000000009';
update private.trip_notice set trn_changed_at = '2037-01-12 10:00+01'
  where trn_trip_id = 'f0000000-0000-0000-0000-000000000009';
insert into trip_member (tmb_trip_id, tmb_group_id, tmb_member_id, tmb_joined_at) values
  ('f0000000-0000-0000-0000-000000000009', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', '2037-01-12 10:01+01');
delete from trip_member
  where tmb_trip_id = 'f0000000-0000-0000-0000-000000000009'
    and tmb_member_id = 'a0000000-0000-0000-0000-000000000005';
select private.prepare_trip_pushes('2037-01-12 10:01:59+01');

select is_empty(
  $$ select phone from message where trip = '09' $$,
  'nothing is said during the two minutes after a change'
);

select private.prepare_trip_pushes('2037-01-12 10:02+01');

select results_eq(
  $$ select phone from message where trip = '09' $$,
  $$ values ('chloe') $$,
  'whoever got in after the change saw the new time, and whoever got out is no longer concerned'
);

update trip set trp_cancelled_at = now() where trp_id = 'f0000000-0000-0000-0000-000000000009';
update private.trip_notice set trn_changed_at = '2037-01-12 10:10+01'
  where trn_trip_id = 'f0000000-0000-0000-0000-000000000009';
select private.prepare_trip_pushes('2037-01-12 10:12+01');

select results_eq(
  $$ select phone, kind from message where trip = '09' order by phone $$,
  $$ values ('bob-1', 'CANCELLED'), ('bob-2', 'CANCELLED'), ('chloe', 'CANCELLED') $$,
  'whoever got in after a new time is told of a later cancellation'
);

update trip set trp_departure_time = '08:15' where trp_id = 'f0000000-0000-0000-0000-000000000010';
update member set mbr_left_at = now() where mbr_id = 'a0000000-0000-0000-0000-000000000005';
select private.prepare_trip_pushes('2037-01-05 10:00+01');

select results_eq(
  $$ select phone from message where trip = '10' $$,
  $$ values ('chloe') $$,
  'someone who left the group is not told, even still aboard'
);

update trip set trp_departure_time = '08:15' where trp_id = 'f0000000-0000-0000-0000-000000000022';
select private.prepare_trip_pushes('2037-01-05 10:00+01');

select is_empty(
  $$ select trip from notice where trip = '22' union all select trip from message where trip = '22' $$,
  'a change nobody has a phone to read is dropped: a phone registered later gets no old news'
);

-- ---------------------------------------------------------------------------
-- Less than an hour before a departure
-- ---------------------------------------------------------------------------

-- From 08:05 to 10:00: whoever leaves home for the old time must know at once.
update trip set trp_departure_time = '10:00' where trp_id = 'f0000000-0000-0000-0000-000000000011';
update private.trip_notice set trn_changed_at = '2037-01-21 07:04+01'
  where trn_trip_id = 'f0000000-0000-0000-0000-000000000011';
select private.prepare_trip_pushes('2037-01-21 07:04:59+01');

select is_empty(
  $$ select phone from message where trip = '11' $$,
  'more than an hour before the old departure, the wait holds'
);

select private.prepare_trip_pushes('2037-01-21 07:05+01');

select results_eq(
  $$ select phone, body from message where trip = '11' $$,
  $$ values ('chloe', 'Voiture de Léa : départ à 10:00 au lieu de 08:05.') $$,
  'an hour before the old departure, the message does not wait, even before 07:30'
);

update trip set trp_departure_time = '08:05' where trp_id = 'f0000000-0000-0000-0000-000000000012';
update private.trip_notice set trn_changed_at = '2037-01-22 07:04+01'
  where trn_trip_id = 'f0000000-0000-0000-0000-000000000012';
select private.prepare_trip_pushes('2037-01-22 07:04:59+01');

select is_empty(
  $$ select phone from message where trip = '12' $$,
  'more than an hour before the new departure, the wait holds'
);

select private.prepare_trip_pushes('2037-01-22 07:05+01');

select results_eq(
  $$ select phone, body from message where trip = '12' $$,
  $$ values ('chloe', 'Voiture de Léa : départ à 08:05 au lieu de 10:00.') $$,
  'an hour before the new departure, the message does not wait'
);

update trip set trp_cancelled_at = now() where trp_id = 'f0000000-0000-0000-0000-000000000025';
update private.trip_notice set trn_changed_at = '2037-02-10 07:04+01'
  where trn_trip_id = 'f0000000-0000-0000-0000-000000000025';
select private.prepare_trip_pushes('2037-02-10 07:04:59+01');

select is_empty(
  $$ select phone from message where trip = '25' $$,
  'more than an hour before the departure, a cancellation waits too'
);

select private.prepare_trip_pushes('2037-02-10 07:05+01');

select results_eq(
  $$ select phone, kind, next_try_at from message where trip = '25' $$,
  $$ values ('chloe', 'CANCELLED', '2037-02-10 07:05+01'::timestamptz) $$,
  'an hour before the departure, a cancellation leaves at once'
);

-- ---------------------------------------------------------------------------
-- Hours, at the group's time
-- ---------------------------------------------------------------------------

-- In the night of Tuesday to Wednesday, for Friday.
update trip set trp_departure_time = '08:15' where trp_id = 'f0000000-0000-0000-0000-000000000013';
update private.trip_notice set trn_changed_at = '2037-01-21 00:10+01'
  where trn_trip_id = 'f0000000-0000-0000-0000-000000000013';
select private.prepare_trip_pushes('2037-01-21 00:12+01');

select is_empty(
  $$ select phone from message where trip = '13' $$,
  'a trip leaving in two days wakes nobody up'
);

select private.prepare_trip_pushes('2037-01-21 07:29:59+01');

select is_empty(
  $$ select phone from message where trip = '13' $$,
  'its message waits until 07:30'
);

select private.prepare_trip_pushes('2037-01-21 07:30+01');

select results_eq(
  $$ select phone from message where trip = '13' $$,
  $$ values ('chloe') $$,
  'its message is prepared at 07:30'
);

update trip set trp_departure_time = '08:15' where trp_id = 'f0000000-0000-0000-0000-000000000014';
update private.trip_notice set trn_changed_at = '2037-01-21 21:00+01'
  where trn_trip_id = 'f0000000-0000-0000-0000-000000000014';
select private.prepare_trip_pushes('2037-01-21 21:02+01');

select results_eq(
  $$ select phone from message where trip = '14' $$,
  $$ values ('chloe') $$,
  'a message about a trip has no limit in the evening'
);

update trip set trp_departure_time = '08:15' where trp_id = 'f0000000-0000-0000-0000-000000000015';
update private.trip_notice set trn_changed_at = '2037-01-26 00:10+01'
  where trn_trip_id = 'f0000000-0000-0000-0000-000000000015';
select private.prepare_trip_pushes('2037-01-26 00:12+01');

select results_eq(
  $$ select phone from message where trip = '15' $$,
  $$ values ('chloe') $$,
  'a trip of the next day is worth a message at night'
);

-- The next day is in another year.
update trip set trp_departure_time = '08:15' where trp_id = 'f0000000-0000-0000-0000-000000000026';
update private.trip_notice set trn_changed_at = '2036-12-31 00:10+01'
  where trn_trip_id = 'f0000000-0000-0000-0000-000000000026';
select private.prepare_trip_pushes('2036-12-31 00:12+01');

select results_eq(
  $$ select phone, title from message where trip = '26' $$,
  $$ values ('chloe', 'Nouvel horaire pour jeudi 1er janvier') $$,
  'on 31 December, a trip of 1 January is a trip of the next day'
);

-- 15:00 UTC on the 5th is 02:00 on the 6th in Nouméa, and 16:00 on the 5th in Paris.
update trip set trp_departure_time = '08:15' where trp_id = 'f0000000-0000-0000-0000-000000000021';
update private.trip_notice set trn_changed_at = '2037-01-05 15:00+00'
  where trn_trip_id = 'f0000000-0000-0000-0000-000000000021';
select private.prepare_trip_pushes('2037-01-05 20:29:59+00');

select is_empty(
  $$ select phone from message where trip = '21' $$,
  'before 07:30 in the time zone of the group, the message waits'
);

select private.prepare_trip_pushes('2037-01-05 20:30+00');

select results_eq(
  $$ select phone, body from message where trip = '21' order by phone $$,
  $$
    values
      ('bob-1', 'Voiture de Chloé : départ à 08:15 au lieu de 08:05.'),
      ('bob-2', 'Voiture de Chloé : départ à 08:15 au lieu de 08:05.')
  $$,
  'at 07:30 in the time zone of the group, it is prepared'
);

-- ---------------------------------------------------------------------------
-- Too late
-- ---------------------------------------------------------------------------

-- From 08:05 to 07:00: the later of the two departures counts.
update trip set trp_departure_time = '07:00' where trp_id = 'f0000000-0000-0000-0000-000000000016';
select private.prepare_trip_pushes('2037-01-28 08:34:59+01');

select results_eq(
  $$ select phone, expires_at from message where trip = '16' $$,
  $$ values ('chloe', '2037-01-28 08:35+01'::timestamptz) $$,
  'a change is still told until 30 minutes after the later of the two departures'
);

update trip set trp_departure_time = '07:00' where trp_id = 'f0000000-0000-0000-0000-000000000017';
select private.prepare_trip_pushes('2037-01-29 08:35+01');

select is_empty(
  $$ select trip from notice where trip = '17' union all select trip from message where trip = '17' $$,
  'after that, it is dropped without a message'
);

update trip set trp_departure_time = '08:15' where trp_id = 'f0000000-0000-0000-0000-000000000018';
update trip set trp_validated_at = now() where trp_id = 'f0000000-0000-0000-0000-000000000018';
select private.prepare_trip_pushes('2037-01-05 10:00+01');

select is_empty(
  $$ select trip from notice where trip = '18' union all select trip from message where trip = '18' $$,
  'a change of a validated trip is dropped without a message'
);

-- ---------------------------------------------------------------------------
-- Drivers without an account
-- ---------------------------------------------------------------------------
update trip set trp_departure_time = '08:15' where trp_id = 'f0000000-0000-0000-0000-000000000019';
select private.prepare_trip_pushes('2037-01-05 10:00+01');

select results_eq(
  $$ select phone, title, body from message where trip = '19' $$,
  $$ values ('chloe', 'Nouvel horaire pour lundi 2 février', 'Ta voiture : départ à 08:15 au lieu de 08:05.') $$,
  'a new time is told without a first name when the driver has none left'
);

set local role authenticated;
set local request.jwt.claim.sub to '66666666-6666-6666-6666-666666666666';
set local request.jwt.claims to '{"sub":"66666666-6666-6666-6666-666666666666","role":"authenticated"}';

select lives_ok(
  $$ select public.delete_my_account() $$,
  'a driver deletes their account'
);

reset role;

select results_eq(
  $$ select trip, kind, old_departure_time, old_return_time from notice $$,
  $$ values ('20', 'CANCELLED', null::time, null::time) $$,
  'the cancellation of their trip outlives the account'
);

select private.prepare_trip_pushes('2037-01-05 10:00+01');

select results_eq(
  $$ select phone, title, body from message where trip = '20' $$,
  $$
    values (
      'chloe', 'Ta voiture de mardi 3 février est annulée',
      'Cette voiture ne part plus. Regarde les autres voitures du jour.'
    )
  $$,
  'the passengers are told without the first name of the driver'
);

-- Léa changed or cancelled nearly every trip above, and Farid drove one.
select is_empty(
  $$ select trip from message where phone in ('lea', 'farid') $$,
  'a driver is never told about their own car'
);

select * from finish();
rollback;
