-- Messages about money: who hears about a payment declared or refused, when a message may
-- leave, what is said when a month closes, and the two reminders that follow.
begin;
create extension if not exists pgtap with schema extensions;

select plan(40);

-- Every time below is given to the functions, never read from the clock. In 2025, the 1st
-- of November was a Saturday, the 1st of August a Friday and the 1st of September a Monday.
-- The triggers write now(): the tests move the time of a notice themselves.

-- Fixtures, written as the table owner. Équipe Nord: Alice, Bob (who left and came back
-- since), Chloé, David, Erin, and Frank who left. Équipe Sud, three hours ahead of Paris in
-- winter: Bob, Grace, and Chloé who left.
insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'alice@exemple.fr'),
  ('22222222-2222-2222-2222-222222222222', 'bob@exemple.fr'),
  ('33333333-3333-3333-3333-333333333333', 'chloe@exemple.fr'),
  ('44444444-4444-4444-4444-444444444444', 'david@exemple.fr'),
  ('55555555-5555-5555-5555-555555555555', 'erin@exemple.fr'),
  ('66666666-6666-6666-6666-666666666666', 'frank@exemple.fr'),
  ('77777777-7777-7777-7777-777777777777', 'grace@exemple.fr');

insert into carpool_group (cpg_id, cpg_name, cpg_time_zone, cpg_created_at) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'Équipe Nord', 'Europe/Paris', '2025-07-01 08:00+00'),
  ('bbbbbbbb-0000-0000-0000-000000000001', 'Équipe Sud', 'Indian/Reunion', '2025-07-01 08:00+00');

insert into member (mbr_id, mbr_group_id, mbr_user_id, mbr_role, mbr_joined_at, mbr_left_at) values
  ('a0000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'ADMIN', '2025-07-01', null),
  ('a0000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'MEMBER', '2025-07-01', '2025-10-10'),
  ('a0000000-0000-0000-0000-000000000022', 'aaaaaaaa-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'MEMBER', '2025-10-20', null),
  ('a0000000-0000-0000-0000-000000000003', 'aaaaaaaa-0000-0000-0000-000000000001', '33333333-3333-3333-3333-333333333333', 'MEMBER', '2025-07-01', null),
  ('a0000000-0000-0000-0000-000000000004', 'aaaaaaaa-0000-0000-0000-000000000001', '44444444-4444-4444-4444-444444444444', 'MEMBER', '2025-07-01', null),
  ('a0000000-0000-0000-0000-000000000005', 'aaaaaaaa-0000-0000-0000-000000000001', '55555555-5555-5555-5555-555555555555', 'MEMBER', '2025-07-01', null),
  ('a0000000-0000-0000-0000-000000000006', 'aaaaaaaa-0000-0000-0000-000000000001', '66666666-6666-6666-6666-666666666666', 'MEMBER', '2025-07-01', '2025-10-10'),
  ('b0000000-0000-0000-0000-000000000002', 'bbbbbbbb-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'ADMIN', '2025-07-01', null),
  ('b0000000-0000-0000-0000-000000000003', 'bbbbbbbb-0000-0000-0000-000000000001', '33333333-3333-3333-3333-333333333333', 'MEMBER', '2025-07-01', '2025-08-01'),
  ('b0000000-0000-0000-0000-000000000007', 'bbbbbbbb-0000-0000-0000-000000000001', '77777777-7777-7777-7777-777777777777', 'MEMBER', '2025-07-01', null);

-- Grace has no phone yet.
insert into private.phone (phn_push_token, phn_user_id, phn_platform, phn_renewed_at) values
  ('ExponentPushToken[alice-1]', '11111111-1111-1111-1111-111111111111', 'ios', now()),
  ('ExponentPushToken[alice-2]', '11111111-1111-1111-1111-111111111111', 'android', now()),
  ('ExponentPushToken[bob]', '22222222-2222-2222-2222-222222222222', 'android', now()),
  ('ExponentPushToken[chloe]', '33333333-3333-3333-3333-333333333333', 'android', now()),
  ('ExponentPushToken[david]', '44444444-4444-4444-4444-444444444444', 'android', now()),
  ('ExponentPushToken[erin]', '55555555-5555-5555-5555-555555555555', 'android', now()),
  ('ExponentPushToken[frank]', '66666666-6666-6666-6666-666666666666', 'android', now());

insert into month_closing (mcl_group_id, mcl_month) values
  ('aaaaaaaa-0000-0000-0000-000000000001', '2025-07-01'),
  ('aaaaaaaa-0000-0000-0000-000000000001', '2025-08-01'),
  ('aaaaaaaa-0000-0000-0000-000000000001', '2025-09-01'),
  ('aaaaaaaa-0000-0000-0000-000000000001', '2025-10-01'),
  ('bbbbbbbb-0000-0000-0000-000000000001', '2025-10-01');

-- September, for the payments. To Alice: Bob (1), Chloé (2), David (3) and Erin (4). Bob
-- owes himself (5): he was two members. Chloé owes Erin (6), David owes Frank (7) and what
-- Bob is owed for his first stay (8).
insert into transfer (trf_id, trf_group_id, trf_month, trf_debtor_id, trf_creditor_id, trf_amount_cents) values
  ('e1000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', '2025-09-01', 'a0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001', 500),
  ('e1000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000001', '2025-09-01', 'a0000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000001', 300),
  ('e1000000-0000-0000-0000-000000000003', 'aaaaaaaa-0000-0000-0000-000000000001', '2025-09-01', 'a0000000-0000-0000-0000-000000000004', 'a0000000-0000-0000-0000-000000000001', 200),
  ('e1000000-0000-0000-0000-000000000004', 'aaaaaaaa-0000-0000-0000-000000000001', '2025-09-01', 'a0000000-0000-0000-0000-000000000005', 'a0000000-0000-0000-0000-000000000001', 150),
  ('e1000000-0000-0000-0000-000000000005', 'aaaaaaaa-0000-0000-0000-000000000001', '2025-09-01', 'a0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000022', 120),
  ('e1000000-0000-0000-0000-000000000006', 'aaaaaaaa-0000-0000-0000-000000000001', '2025-09-01', 'a0000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000005', 110),
  ('e1000000-0000-0000-0000-000000000007', 'aaaaaaaa-0000-0000-0000-000000000001', '2025-09-01', 'a0000000-0000-0000-0000-000000000004', 'a0000000-0000-0000-0000-000000000006', 100),
  ('e1000000-0000-0000-0000-000000000008', 'aaaaaaaa-0000-0000-0000-000000000001', '2025-09-01', 'a0000000-0000-0000-0000-000000000004', 'a0000000-0000-0000-0000-000000000002', 90);

-- October, for the closing and its reminders. Bob owes Alice (1) and, for his first stay,
-- Erin (2). Chloé owes Alice (3), David owes Erin (4), and Erin has already declared what
-- she owes David (5). In Équipe Sud, Grace owes Bob (6).
insert into transfer (trf_id, trf_group_id, trf_month, trf_debtor_id, trf_creditor_id, trf_amount_cents, trf_declared_at) values
  ('e2000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', '2025-10-01', 'a0000000-0000-0000-0000-000000000022', 'a0000000-0000-0000-0000-000000000001', 500, null),
  ('e2000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000001', '2025-10-01', 'a0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000005', 400, null),
  ('e2000000-0000-0000-0000-000000000003', 'aaaaaaaa-0000-0000-0000-000000000001', '2025-10-01', 'a0000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000001', 300, null),
  ('e2000000-0000-0000-0000-000000000004', 'aaaaaaaa-0000-0000-0000-000000000001', '2025-10-01', 'a0000000-0000-0000-0000-000000000004', 'a0000000-0000-0000-0000-000000000005', 200, null),
  ('e2000000-0000-0000-0000-000000000005', 'aaaaaaaa-0000-0000-0000-000000000001', '2025-10-01', 'a0000000-0000-0000-0000-000000000005', 'a0000000-0000-0000-0000-000000000004', 100, '2025-11-02'),
  ('e2000000-0000-0000-0000-000000000006', 'bbbbbbbb-0000-0000-0000-000000000001', '2025-10-01', 'b0000000-0000-0000-0000-000000000007', 'b0000000-0000-0000-0000-000000000002', 700, null);

-- July: Chloé owes Alice. August: Chloé owes Erin, David owes Alice.
insert into transfer (trf_id, trf_group_id, trf_month, trf_debtor_id, trf_creditor_id, trf_amount_cents) values
  ('e3000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', '2025-07-01', 'a0000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000001', 300),
  ('e4000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', '2025-08-01', 'a0000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000005', 300),
  ('e4000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000001', '2025-08-01', 'a0000000-0000-0000-0000-000000000004', 'a0000000-0000-0000-0000-000000000001', 200);

-- What the tests read, as the table owner: the messages by the name of the phone, the
-- payments to announce by the last digit of their transfer, and what groups were told.
create temporary view message as
  select substring(p.psh_push_token from '\[(.+)\]') as phone, p.psh_kind as kind,
      p.psh_title as title, p.psh_body as body, p.psh_data as data
    from private.push p;
create temporary view notice as
  select right(n.tfn_transfer_id::text, 1) as transfer, n.tfn_kind as kind
    from private.transfer_notice n;
create temporary view told as
  select g.cpg_name as group_name, n.mtn_month as month, n.mtn_day as day, n.mtn_kind as kind
    from private.month_notice n
    join public.carpool_group g on g.cpg_id = n.mtn_group_id;

-- ---------------------------------------------------------------------------
-- A payment declared: Bob to Alice, on a Wednesday
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claim.sub to '22222222-2222-2222-2222-222222222222';
set local request.jwt.claims to '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';

select public.declare_payment('e1000000-0000-0000-0000-000000000001');

reset role;

select results_eq(
  $$ select transfer, kind from notice $$,
  $$ values ('1', 'DECLARED') $$,
  'a payment declared is written down'
);

update private.transfer_notice set tfn_changed_at = '2025-11-05 10:00 Europe/Paris';
select private.prepare_transfer_pushes('2025-11-05 10:01 Europe/Paris');

select is_empty(
  $$ select * from message $$,
  'nothing is said during the first two minutes'
);

select private.prepare_transfer_pushes('2025-11-05 10:02 Europe/Paris');

select results_eq(
  $$ select phone, kind, title, body from message order by phone $$,
  $$
    values
      ('alice-1', 'DECLARED', 'Paiement à confirmer', 'Ouvre Soldes pour répondre.'),
      ('alice-2', 'DECLARED', 'Paiement à confirmer', 'Ouvre Soldes pour répondre.')
  $$,
  'the creditor hears about it on each of their phones, without a name nor an amount'
);

select results_eq(
  $$ select distinct data from message $$,
  $$ values ('{"screen": "BALANCES", "groupId": "aaaaaaaa-0000-0000-0000-000000000001"}'::jsonb) $$,
  'the message opens the balances of the group'
);

select is_empty(
  $$ select * from notice $$,
  'what is announced is no longer waiting'
);

select private.prepare_transfer_pushes('2025-11-05 10:03 Europe/Paris');

select results_eq(
  $$ select count(*)::integer from message $$,
  $$ values (2) $$,
  'and is announced once'
);

delete from private.push;

-- ---------------------------------------------------------------------------
-- A declaration withdrawn, a payment refused
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claim.sub to '33333333-3333-3333-3333-333333333333';
set local request.jwt.claims to '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';

select public.declare_payment('e1000000-0000-0000-0000-000000000002');
select public.cancel_payment('e1000000-0000-0000-0000-000000000002');

reset role;

select is_empty(
  $$ select * from notice $$,
  'a declaration withdrawn by the debtor is announced to nobody'
);

set local role authenticated;
set local request.jwt.claim.sub to '44444444-4444-4444-4444-444444444444';
set local request.jwt.claims to '{"sub":"44444444-4444-4444-4444-444444444444","role":"authenticated"}';

select public.declare_payment('e1000000-0000-0000-0000-000000000003');

set local request.jwt.claim.sub to '11111111-1111-1111-1111-111111111111';
set local request.jwt.claims to '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select public.refuse_payment('e1000000-0000-0000-0000-000000000003');

reset role;

select results_eq(
  $$ select transfer, kind from notice $$,
  $$ values ('3', 'REFUSED') $$,
  'a refusal replaces the declaration not announced yet'
);

update private.transfer_notice set tfn_changed_at = '2025-11-05 10:00 Europe/Paris';
select private.prepare_transfer_pushes('2025-11-05 10:02 Europe/Paris');

select results_eq(
  $$ select phone, kind, title, body from message order by phone $$,
  $$ values ('david', 'REFUSED', 'Un paiement est à revoir', 'Ouvre Soldes pour voir lequel.') $$,
  'only the debtor hears about a refusal'
);

delete from private.push;

set local role authenticated;

select public.refuse_payment('e1000000-0000-0000-0000-000000000004');

reset role;

select is_empty(
  $$ select * from notice $$,
  'refusing a payment nobody declared is announced to nobody'
);

-- ---------------------------------------------------------------------------
-- Nobody to tell
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claim.sub to '22222222-2222-2222-2222-222222222222';
set local request.jwt.claims to '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';

select public.declare_payment('e1000000-0000-0000-0000-000000000005');

reset role;

select is_empty(
  $$ select * from notice $$,
  'someone who left and came back is not told about their own payment'
);

set local role authenticated;
set local request.jwt.claim.sub to '33333333-3333-3333-3333-333333333333';
set local request.jwt.claims to '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';

select public.declare_payment('e1000000-0000-0000-0000-000000000006');

set local request.jwt.claim.sub to '55555555-5555-5555-5555-555555555555';
set local request.jwt.claims to '{"sub":"55555555-5555-5555-5555-555555555555","role":"authenticated"}';

select public.confirm_payment('e1000000-0000-0000-0000-000000000006');

reset role;

update private.transfer_notice set tfn_changed_at = '2025-11-05 10:00 Europe/Paris';
select private.prepare_transfer_pushes('2025-11-05 10:02 Europe/Paris');

select is_empty(
  $$ select * from message $$,
  'a payment confirmed in the meantime has nothing left to confirm'
);

select is_empty(
  $$ select * from notice $$,
  'and stops waiting'
);

set local role authenticated;
set local request.jwt.claim.sub to '44444444-4444-4444-4444-444444444444';
set local request.jwt.claims to '{"sub":"44444444-4444-4444-4444-444444444444","role":"authenticated"}';

select public.declare_payment('e1000000-0000-0000-0000-000000000007');
select public.declare_payment('e1000000-0000-0000-0000-000000000008');

reset role;

update private.transfer_notice set tfn_changed_at = '2025-11-05 10:00 Europe/Paris';
select private.prepare_transfer_pushes('2025-11-05 10:02 Europe/Paris');

select results_eq(
  $$ select phone, kind from message order by phone $$,
  $$ values ('bob', 'DECLARED') $$,
  'Bob is found through his new stay, Frank cannot open the balances of a group he left'
);

select is_empty(
  $$ select * from notice $$,
  'a notice without anybody to tell does not stay'
);

delete from private.push;

-- ---------------------------------------------------------------------------
-- Monday to Friday, from 07:30 to 20:00
-- ---------------------------------------------------------------------------

-- The first transfer is still declared. The 7th of November was a Friday.
insert into private.transfer_notice (tfn_transfer_id, tfn_kind, tfn_changed_at) values
  ('e1000000-0000-0000-0000-000000000001', 'DECLARED', '2025-11-07 19:50 Europe/Paris');

select private.prepare_transfer_pushes('2025-11-07 20:00 Europe/Paris');
select is_empty($$ select * from message $$, 'nothing is said about money from 20:00 on');

select private.prepare_transfer_pushes('2025-11-08 10:00 Europe/Paris');
select is_empty($$ select * from message $$, 'nor on a Saturday');

select private.prepare_transfer_pushes('2025-11-09 10:00 Europe/Paris');
select is_empty($$ select * from message $$, 'nor on a Sunday');

select private.prepare_transfer_pushes('2025-11-10 07:29 Europe/Paris');
select is_empty($$ select * from message $$, 'nor before 07:30 on Monday');

select private.prepare_transfer_pushes('2025-11-10 07:30 Europe/Paris');

select results_eq(
  $$ select phone, kind from message order by phone $$,
  $$ values ('alice-1', 'DECLARED'), ('alice-2', 'DECLARED') $$,
  'what waited leaves on Monday at 07:30'
);

delete from private.push;
insert into private.transfer_notice (tfn_transfer_id, tfn_kind, tfn_changed_at) values
  ('e1000000-0000-0000-0000-000000000001', 'DECLARED', '2025-11-10 19:50 Europe/Paris');
select private.prepare_transfer_pushes('2025-11-10 19:59 Europe/Paris');

select results_eq(
  $$ select count(*)::integer from message $$,
  $$ values (2) $$,
  'a message still leaves at 19:59'
);

delete from private.push;

-- ---------------------------------------------------------------------------
-- October is closed: the 1st of November was a Saturday
-- ---------------------------------------------------------------------------
select private.prepare_month_pushes('2025-11-01 09:00 Europe/Paris');
select is_empty($$ select * from told $$, 'a closing on a Saturday is not announced that day');

select private.prepare_month_pushes('2025-11-02 10:00 Europe/Paris');
select is_empty($$ select * from told $$, 'nor on the Sunday');

select private.prepare_month_pushes('2025-11-03 08:59 Europe/Paris');

select results_eq(
  $$ select group_name, month, day, kind from told $$,
  $$ values ('Équipe Sud', '2025-10-01'::date, '2025-11-03'::date, 'CLOSED') $$,
  'before 09:00 on Monday in Paris, only the group where it is almost noon is told'
);

select private.prepare_month_pushes('2025-11-03 09:00 Europe/Paris');

select results_eq(
  $$ select phone, kind, title, body from message order by phone $$,
  $$
    values
      ('bob', 'CLOSED', 'Octobre est clos (Équipe Nord)', '2 remboursements t’attendent dans Soldes.'),
      ('chloe', 'CLOSED', 'Octobre est clos', 'Un remboursement t’attend dans Soldes.'),
      ('david', 'CLOSED', 'Octobre est clos', 'Un remboursement t’attend dans Soldes.')
  $$,
  'on Monday at 09:00, one message per debtor who has not declared, the group named when they have several, nothing for the creditors'
);

select results_eq(
  $$ select group_name, month, day, kind from told order by group_name $$,
  $$
    values
      ('Équipe Nord', '2025-10-01'::date, '2025-11-03'::date, 'CLOSED'),
      ('Équipe Sud', '2025-10-01'::date, '2025-11-03'::date, 'CLOSED')
  $$,
  'a group is marked as told, even when its debtors have no phone'
);

-- Grace gets her phone on the Tuesday.
insert into private.phone (phn_push_token, phn_user_id, phn_platform, phn_renewed_at) values
  ('ExponentPushToken[grace]', '77777777-7777-7777-7777-777777777777', 'ios', now());
select private.prepare_month_pushes('2025-11-03 09:01 Europe/Paris');
select private.prepare_month_pushes('2025-11-04 09:00 Europe/Paris');

select results_eq(
  $$ select count(*)::integer from message $$,
  $$ values (3) $$,
  'a closing is announced once, and not to a phone registered later'
);

delete from private.push;

-- ---------------------------------------------------------------------------
-- The reminders of October: Mondays 10 and 17 November
-- ---------------------------------------------------------------------------
select private.prepare_month_pushes('2025-11-10 09:00 Europe/Paris');

select results_eq(
  $$ select phone, kind, title, body from message order by phone $$,
  $$
    values
      ('bob', 'REMINDER', 'Petit rappel (Équipe Nord)', '2 remboursements pour octobre t’attendent. Déjà payé ? Dis-le dans Soldes.'),
      ('chloe', 'REMINDER', 'Petit rappel', 'Un remboursement pour octobre t’attend. Déjà payé ? Dis-le dans Soldes.'),
      ('david', 'REMINDER', 'Petit rappel', 'Un remboursement pour octobre t’attend. Déjà payé ? Dis-le dans Soldes.'),
      ('grace', 'REMINDER', 'Petit rappel', 'Un remboursement pour octobre t’attend. Déjà payé ? Dis-le dans Soldes.')
  $$,
  'the debtors who have not declared are reminded on the Monday, without a name nor an amount'
);

select private.prepare_month_pushes('2025-11-10 09:01 Europe/Paris');
select private.prepare_month_pushes('2025-11-10 15:00 Europe/Paris');

select results_eq(
  $$ select count(*)::integer from message $$,
  $$ values (4) $$,
  'once that day'
);

delete from private.push;

-- Chloé declares her payment. Erin deletes her account: nobody waits for David's money any
-- more, nor for one of the two transfers of Bob.
update transfer set trf_declared_at = '2025-11-12 12:00 Europe/Paris'
  where trf_id = 'e2000000-0000-0000-0000-000000000003';
delete from auth.users where id = '55555555-5555-5555-5555-555555555555';
select private.prepare_month_pushes('2025-11-17 09:00 Europe/Paris');

select results_eq(
  $$ select phone, title, body from message order by phone $$,
  $$
    values
      ('bob', 'Petit rappel (Équipe Nord)', 'Un remboursement pour octobre t’attend. Déjà payé ? Dis-le dans Soldes.'),
      ('grace', 'Petit rappel', 'Un remboursement pour octobre t’attend. Déjà payé ? Dis-le dans Soldes.')
  $$,
  'no reminder once the payment is declared, nor for a creditor who deleted their account'
);

delete from private.push;

-- The rest of November, then a Monday of December: November itself is not closed.
select private.prepare_month_pushes(day.local_ten)
  from generate_series(
    '2025-11-18 10:00 Europe/Paris'::timestamptz, '2025-11-30 10:00 Europe/Paris', interval '1 day'
  ) as day (local_ten);
select private.prepare_month_pushes('2025-12-08 10:00 Europe/Paris');

select is_empty(
  $$ select * from message $$,
  'no third reminder, and nothing about a month older than the last one'
);

select results_eq(
  $$ select day, kind from told where group_name = 'Équipe Nord' order by day $$,
  $$
    values
      ('2025-11-03'::date, 'CLOSED'), ('2025-11-10'::date, 'REMINDER'),
      ('2025-11-17'::date, 'REMINDER')
  $$,
  'the closing and two reminders are all a group is told about a month, the 17th included'
);

-- ---------------------------------------------------------------------------
-- Every day of August 2025, for July: its Mondays are the 4th, 11th, 18th and 25th
-- ---------------------------------------------------------------------------
select private.prepare_month_pushes(day.local_ten)
  from generate_series(
    '2025-08-01 10:00 Europe/Paris'::timestamptz, '2025-08-31 10:00 Europe/Paris', interval '1 day'
  ) as day (local_ten);

select results_eq(
  $$ select day, kind from told where month = '2025-07-01' order by day $$,
  $$
    values
      ('2025-08-01'::date, 'CLOSED'), ('2025-08-04'::date, 'REMINDER'),
      ('2025-08-11'::date, 'REMINDER')
  $$,
  'the reminders fall on the two Mondays between the 4th and the 17th, the 4th included'
);

select results_eq(
  $$ select phone, kind, count(*)::integer from message group by phone, kind order by kind $$,
  $$ values ('chloe', 'CLOSED', 1), ('chloe', 'REMINDER', 2) $$,
  'the debtor of July gets three messages in the whole month'
);

delete from private.push;

-- ---------------------------------------------------------------------------
-- A closing announced late: August, told on Monday 8 September
-- ---------------------------------------------------------------------------
select private.prepare_month_pushes('2025-09-05 20:00 Europe/Paris');

select is_empty(
  $$ select * from told where month = '2025-08-01' $$,
  'a closing is not announced from 20:00 on'
);

select private.prepare_month_pushes('2025-09-08 09:00 Europe/Paris');
select private.prepare_month_pushes('2025-09-08 15:00 Europe/Paris');

-- The creditor of Chloé has no account any more: declaring still settles her transfer.
select results_eq(
  $$ select phone, kind, title, body from message order by phone $$,
  $$
    values
      ('chloe', 'CLOSED', 'Août est clos', 'Un remboursement t’attend dans Soldes.'),
      ('david', 'CLOSED', 'Août est clos', 'Un remboursement t’attend dans Soldes.')
  $$,
  'no reminder on the day of a late closing message, which counts a creditor without an account'
);

delete from private.push;
select private.prepare_month_pushes('2025-09-15 09:00 Europe/Paris');

select results_eq(
  $$ select phone, kind, body from message order by phone $$,
  $$ values ('david', 'REMINDER', 'Un remboursement pour août t’attend. Déjà payé ? Dis-le dans Soldes.') $$,
  'the reminder comes on the next Monday, and leaves out a creditor without an account'
);

select results_eq(
  $$ select day, kind from told where month = '2025-08-01' order by day $$,
  $$ values ('2025-09-08'::date, 'CLOSED'), ('2025-09-15'::date, 'REMINDER') $$,
  'a closing told late leaves a single reminder'
);

delete from private.push;

-- ---------------------------------------------------------------------------
-- December closes in January: the last month belongs to the year before
-- ---------------------------------------------------------------------------
insert into month_closing (mcl_group_id, mcl_month) values
  ('aaaaaaaa-0000-0000-0000-000000000001', '2025-12-01');
insert into transfer (trf_id, trf_group_id, trf_month, trf_debtor_id, trf_creditor_id, trf_amount_cents) values
  ('e5000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', '2025-12-01', 'a0000000-0000-0000-0000-000000000004', 'a0000000-0000-0000-0000-000000000001', 200);

-- The 1st of January 2026 was a Thursday.
select private.prepare_month_pushes('2026-01-01 09:00 Europe/Paris');

select results_eq(
  $$ select phone, kind, title, body from message order by phone $$,
  $$ values ('david', 'CLOSED', 'Décembre est clos', 'Un remboursement t’attend dans Soldes.') $$,
  'the closing of December is announced on the 1st of January'
);

select results_eq(
  $$ select group_name, month, day, kind from told where day >= '2026-01-01' $$,
  $$ values ('Équipe Nord', '2025-12-01'::date, '2026-01-01'::date, 'CLOSED') $$,
  'and is written down under the month of the year before'
);

select * from finish();
rollback;
