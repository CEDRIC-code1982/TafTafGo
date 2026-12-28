-- Settling a transfer: who declares, cancels, confirms or refuses a payment, what it
-- books, what becomes of the transfers of deleted accounts, and who reads what.
begin;
create extension if not exists pgtap with schema extensions;

select plan(48);

select set_config('test.current_month', date_trunc('month', now() at time zone 'Europe/Paris')::date::text, true);

-- Fixtures, written as the table owner. Group A: Alice, Bob (who left and came back
-- since), Chloé, David, Erin, Henri. Group B: Frank and Grace. Group C: Frank alone.
insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'alice@exemple.fr'),
  ('22222222-2222-2222-2222-222222222222', 'bob@exemple.fr'),
  ('33333333-3333-3333-3333-333333333333', 'chloe@exemple.fr'),
  ('44444444-4444-4444-4444-444444444444', 'david@exemple.fr'),
  ('55555555-5555-5555-5555-555555555555', 'erin@exemple.fr'),
  ('66666666-6666-6666-6666-666666666666', 'frank@exemple.fr'),
  ('77777777-7777-7777-7777-777777777777', 'grace@exemple.fr'),
  ('88888888-8888-8888-8888-888888888888', 'henri@exemple.fr');

insert into profile (prf_user_id, prf_first_name) values
  ('11111111-1111-1111-1111-111111111111', 'Alice'),
  ('22222222-2222-2222-2222-222222222222', 'Bob'),
  ('33333333-3333-3333-3333-333333333333', 'Chloé'),
  ('44444444-4444-4444-4444-444444444444', 'David'),
  ('55555555-5555-5555-5555-555555555555', 'Erin'),
  ('66666666-6666-6666-6666-666666666666', 'Frank'),
  ('77777777-7777-7777-7777-777777777777', 'Grace'),
  ('88888888-8888-8888-8888-888888888888', 'Henri');

insert into carpool_group (cpg_id, cpg_name, cpg_time_zone, cpg_created_at) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'Groupe A', 'Europe/Paris', '2025-09-01 08:00+00'),
  ('bbbbbbbb-0000-0000-0000-000000000001', 'Groupe B', 'Europe/Paris', '2025-09-01 08:00+00'),
  ('cccccccc-0000-0000-0000-000000000001', 'Groupe C', 'Europe/Paris', '2025-09-01 08:00+00');

insert into member (mbr_id, mbr_group_id, mbr_user_id, mbr_role, mbr_joined_at, mbr_left_at) values
  ('a0000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'ADMIN', '2025-09-01', null),
  ('a0000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'MEMBER', '2025-09-01', '2025-12-02'),
  ('a0000000-0000-0000-0000-000000000003', 'aaaaaaaa-0000-0000-0000-000000000001', '33333333-3333-3333-3333-333333333333', 'MEMBER', '2025-09-01', null),
  ('a0000000-0000-0000-0000-000000000004', 'aaaaaaaa-0000-0000-0000-000000000001', '44444444-4444-4444-4444-444444444444', 'MEMBER', '2025-09-01', null),
  ('a0000000-0000-0000-0000-000000000005', 'aaaaaaaa-0000-0000-0000-000000000001', '55555555-5555-5555-5555-555555555555', 'MEMBER', '2025-09-01', null),
  ('a0000000-0000-0000-0000-000000000008', 'aaaaaaaa-0000-0000-0000-000000000001', '88888888-8888-8888-8888-888888888888', 'MEMBER', '2025-09-01', null),
  ('a0000000-0000-0000-0000-000000000022', 'aaaaaaaa-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'MEMBER', '2025-12-10', null),
  ('b0000000-0000-0000-0000-000000000006', 'bbbbbbbb-0000-0000-0000-000000000001', '66666666-6666-6666-6666-666666666666', 'ADMIN', '2025-09-01', null),
  ('b0000000-0000-0000-0000-000000000007', 'bbbbbbbb-0000-0000-0000-000000000001', '77777777-7777-7777-7777-777777777777', 'MEMBER', '2025-09-01', null),
  ('c0000000-0000-0000-0000-000000000006', 'cccccccc-0000-0000-0000-000000000001', '66666666-6666-6666-6666-666666666666', 'ADMIN', '2025-09-01', null);

insert into month_closing (mcl_group_id, mcl_month) values
  ('aaaaaaaa-0000-0000-0000-000000000001', '2025-09-01'),
  ('aaaaaaaa-0000-0000-0000-000000000001', '2025-10-01'),
  ('aaaaaaaa-0000-0000-0000-000000000001', '2025-11-01'),
  ('bbbbbbbb-0000-0000-0000-000000000001', '2025-11-01'),
  ('cccccccc-0000-0000-0000-000000000001', '2025-11-01');

-- November: Bob and Chloé owe Alice (1, 2), Bob owes Erin (5), Henri owes Alice (8).
-- October: David owes Alice (3), Chloé owes Erin (6), Henri owes Erin (7).
-- September: settled (4). Group B: Frank owes Grace (9).
insert into transfer (trf_id, trf_group_id, trf_month, trf_debtor_id, trf_creditor_id, trf_amount_cents, trf_declared_at, trf_confirmed_at) values
  ('e1000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', '2025-11-01', 'a0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001', 500, null, null),
  ('e1000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000001', '2025-11-01', 'a0000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000001', 300, null, null),
  ('e1000000-0000-0000-0000-000000000003', 'aaaaaaaa-0000-0000-0000-000000000001', '2025-10-01', 'a0000000-0000-0000-0000-000000000004', 'a0000000-0000-0000-0000-000000000001', 200, null, null),
  ('e1000000-0000-0000-0000-000000000004', 'aaaaaaaa-0000-0000-0000-000000000001', '2025-09-01', 'a0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001', 100, '2025-10-02', '2025-10-03'),
  ('e1000000-0000-0000-0000-000000000005', 'aaaaaaaa-0000-0000-0000-000000000001', '2025-11-01', 'a0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000005', 150, null, null),
  ('e1000000-0000-0000-0000-000000000006', 'aaaaaaaa-0000-0000-0000-000000000001', '2025-10-01', 'a0000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000005', 120, '2025-11-02', null),
  ('e1000000-0000-0000-0000-000000000007', 'aaaaaaaa-0000-0000-0000-000000000001', '2025-10-01', 'a0000000-0000-0000-0000-000000000008', 'a0000000-0000-0000-0000-000000000005', 90, null, null),
  ('e1000000-0000-0000-0000-000000000008', 'aaaaaaaa-0000-0000-0000-000000000001', '2025-11-01', 'a0000000-0000-0000-0000-000000000008', 'a0000000-0000-0000-0000-000000000001', 80, null, null),
  ('e1000000-0000-0000-0000-000000000009', 'bbbbbbbb-0000-0000-0000-000000000001', '2025-11-01', 'b0000000-0000-0000-0000-000000000006', 'b0000000-0000-0000-0000-000000000007', 700, null, null);

-- Read as the table owner, whoever is signed in: the state of a transfer, and the
-- payment it booked.
create temporary view transfer_status as
  select trf_id as id,
      case
        when trf_confirmed_at is not null then 'CONFIRMED'
        when trf_declared_at is not null then 'DECLARED'
        else 'TO_PAY'
      end as status
    from transfer;
create temporary view payment as
  select lge_origin_id as transfer_id, lge_debtor_id as debtor_id, lge_creditor_id as creditor_id,
      lge_amount_cents as amount_cents, lge_author_id as author_id, lge_month as month
    from ledger_entry
    where lge_kind = 'PAYMENT';
create temporary view my_closed_transfer as
  select c.group_name::text as group_name, c.month, t.item ->> 'transfer_id' as transfer_id,
      t.item -> 'debtor' ->> 'first_name' as debtor_name, t.item ->> 'status' as status, t.item_rank
    from public.list_my_closed_months() c
    cross join lateral jsonb_array_elements(c.transfers) with ordinality as t (item, item_rank);
alter view my_closed_transfer set (security_invoker = true);
grant select on my_closed_transfer to authenticated;

-- ---------------------------------------------------------------------------
-- Without a session
-- ---------------------------------------------------------------------------
set local role authenticated;

select throws_ok(
  $$ select public.declare_payment('e1000000-0000-0000-0000-000000000001') $$,
  'P0001', 'NOT_AUTHENTICATED',
  'declaring a payment needs a session'
);

select throws_ok(
  $$ select * from public.list_my_closed_months() $$,
  'P0001', 'NOT_AUTHENTICATED',
  'the closed months need a session'
);

-- ---------------------------------------------------------------------------
-- What a member reads
-- ---------------------------------------------------------------------------
set local request.jwt.claim.sub to '11111111-1111-1111-1111-111111111111';
set local request.jwt.claims to '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select results_eq(
  $$
    select month, right(transfer_id, 1), status from my_closed_transfer
    order by month desc, item_rank
  $$,
  $$
    values
      ('2025-11-01'::date, '1', 'TO_PAY'), ('2025-11-01'::date, '2', 'TO_PAY'),
      ('2025-11-01'::date, '5', 'TO_PAY'), ('2025-11-01'::date, '8', 'TO_PAY'),
      ('2025-10-01'::date, '3', 'TO_PAY'), ('2025-10-01'::date, '6', 'DECLARED'),
      ('2025-10-01'::date, '7', 'TO_PAY')
  $$,
  'a member reads every transfer of the unsettled months, the biggest first, and no older settled month'
);

select is_empty(
  $$ select * from transfer where trf_group_id = 'bbbbbbbb-0000-0000-0000-000000000001' $$,
  'a member does not read the transfers of another group'
);

set local request.jwt.claim.sub to '66666666-6666-6666-6666-666666666666';
set local request.jwt.claims to '{"sub":"66666666-6666-6666-6666-666666666666","role":"authenticated"}';

select results_eq(
  $$ select group_name::text, month, transfers from public.list_my_closed_months() $$,
  $$
    values
      ('Groupe B', '2025-11-01'::date, '[{
        "transfer_id": "e1000000-0000-0000-0000-000000000009",
        "debtor": {"member_id": "b0000000-0000-0000-0000-000000000006", "first_name": "Frank", "is_me": true},
        "creditor": {"member_id": "b0000000-0000-0000-0000-000000000007", "first_name": "Grace", "is_me": false},
        "amount_cents": 700,
        "status": "TO_PAY"
      }]'::jsonb),
      ('Groupe C', '2025-11-01'::date, '[]'::jsonb)
  $$,
  'each group gives its last closed month, even without any transfer'
);

select results_eq(
  $$ select trf_id from transfer $$,
  $$ values ('e1000000-0000-0000-0000-000000000009'::uuid) $$,
  'the row level security leaves only the transfers of the groups of the caller'
);

select throws_ok(
  $$ select public.declare_payment('e1000000-0000-0000-0000-000000000001') $$,
  'P0001', 'TRANSFER_NOT_FOUND',
  'a user of another group does not declare a payment'
);

select throws_ok(
  $$ select public.confirm_payment('e1000000-0000-0000-0000-000000000001') $$,
  'P0001', 'TRANSFER_NOT_FOUND',
  'nor confirm one'
);

-- ---------------------------------------------------------------------------
-- Declaring, cancelling, refusing
-- ---------------------------------------------------------------------------
set local request.jwt.claim.sub to '22222222-2222-2222-2222-222222222222';
set local request.jwt.claims to '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';

select throws_ok(
  $$ select public.declare_payment('e1000000-0000-0000-0000-000000000002') $$,
  'P0001', 'TRANSFER_NOT_FOUND',
  'nobody declares the payment of someone else'
);

select throws_ok(
  $$ select public.confirm_payment('e1000000-0000-0000-0000-000000000001') $$,
  'P0001', 'TRANSFER_NOT_FOUND',
  'a debtor does not confirm their own payment'
);

select throws_ok(
  $$ select public.refuse_payment('e1000000-0000-0000-0000-000000000001') $$,
  'P0001', 'TRANSFER_NOT_FOUND',
  'nor refuse it'
);

select throws_ok(
  $$ select public.declare_payment(null) $$,
  'P0001', 'TRANSFER_NOT_FOUND',
  'a transfer that does not exist is not declared'
);

select lives_ok(
  $$ select public.declare_payment('e1000000-0000-0000-0000-000000000001') $$,
  'Bob, who left and came back, declares what he owed for his first stay'
);

select results_eq(
  $$ select status from my_closed_transfer where transfer_id = 'e1000000-0000-0000-0000-000000000001' $$,
  $$ values ('DECLARED') $$,
  'a declared payment waits for its confirmation'
);

select lives_ok(
  $$ select public.declare_payment('e1000000-0000-0000-0000-000000000001') $$,
  'declaring twice is harmless'
);

select lives_ok(
  $$ select public.cancel_payment('e1000000-0000-0000-0000-000000000001') $$,
  'Bob takes his declaration back'
);

select results_eq(
  $$ select status from my_closed_transfer where transfer_id = 'e1000000-0000-0000-0000-000000000001' $$,
  $$ values ('TO_PAY') $$,
  'a cancelled declaration puts the transfer back to pay'
);

select public.declare_payment('e1000000-0000-0000-0000-000000000001');

set local request.jwt.claim.sub to '11111111-1111-1111-1111-111111111111';
set local request.jwt.claims to '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select throws_ok(
  $$ select public.declare_payment('e1000000-0000-0000-0000-000000000001') $$,
  'P0001', 'TRANSFER_NOT_FOUND',
  'a creditor does not declare the payment they wait for'
);

select throws_ok(
  $$ select public.cancel_payment('e1000000-0000-0000-0000-000000000001') $$,
  'P0001', 'TRANSFER_NOT_FOUND',
  'nor take it back'
);

select lives_ok(
  $$ select public.refuse_payment('e1000000-0000-0000-0000-000000000001') $$,
  'Alice says she received nothing'
);

select results_eq(
  $$ select status from my_closed_transfer where transfer_id = 'e1000000-0000-0000-0000-000000000001' $$,
  $$ values ('TO_PAY') $$,
  'a refused payment is to pay again'
);

reset role;

select is_empty($$ select * from payment $$, 'nothing is booked before a confirmation');

-- ---------------------------------------------------------------------------
-- Confirming
-- ---------------------------------------------------------------------------
set local role authenticated;

select lives_ok(
  $$ select public.confirm_payment('e1000000-0000-0000-0000-000000000001') $$,
  'Alice confirms a payment Bob did not declare: cash'
);

select lives_ok(
  $$ select public.confirm_payment('e1000000-0000-0000-0000-000000000001') $$,
  'confirming twice is harmless'
);

select throws_ok(
  $$ select public.refuse_payment('e1000000-0000-0000-0000-000000000001') $$,
  'P0001', 'TRANSFER_CONFIRMED',
  'a confirmation is final for the creditor'
);

set local request.jwt.claim.sub to '22222222-2222-2222-2222-222222222222';
set local request.jwt.claims to '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';

select throws_ok(
  $$ select public.cancel_payment('e1000000-0000-0000-0000-000000000001') $$,
  'P0001', 'TRANSFER_CONFIRMED',
  'and for the debtor'
);

select lives_ok(
  $$ select public.declare_payment('e1000000-0000-0000-0000-000000000001') $$,
  'declaring a payment already confirmed is harmless'
);

reset role;

select results_eq(
  $$ select * from payment $$,
  $$
    values (
      'e1000000-0000-0000-0000-000000000001'::uuid, 'a0000000-0000-0000-0000-000000000001'::uuid,
      'a0000000-0000-0000-0000-000000000002'::uuid, 500, 'a0000000-0000-0000-0000-000000000001'::uuid,
      current_setting('test.current_month')::date
    )
  $$,
  'a confirmation books one payment, in the current month, that gives the debtor their due back'
);

select is_empty(
  $$ select * from member_month_share where mms_month = current_setting('test.current_month')::date $$,
  'a payment does not count in the shares of the current month'
);

-- ---------------------------------------------------------------------------
-- What never changes
-- ---------------------------------------------------------------------------
select throws_ok(
  $$ update transfer set trf_amount_cents = 1 where trf_id = 'e1000000-0000-0000-0000-000000000002' $$,
  'P0001', 'TRANSFER_FROZEN',
  'the amount of a transfer never changes'
);

select throws_ok(
  $$ update transfer set trf_confirmed_at = null where trf_id = 'e1000000-0000-0000-0000-000000000001' $$,
  'P0001', 'TRANSFER_FROZEN',
  'a confirmed transfer never changes'
);

select throws_ok(
  $$ delete from transfer where trf_id = 'e1000000-0000-0000-0000-000000000002' $$,
  'P0001', 'APPEND_ONLY',
  'a transfer is never deleted'
);

-- Notices and messages reference transfers: without cascade, Postgres refuses before the
-- trigger runs.
select throws_ok(
  $$ truncate transfer cascade $$,
  'P0001', 'APPEND_ONLY',
  'nor truncated'
);

set local role service_role;

select throws_ok(
  $$ delete from transfer $$,
  '42501', null,
  'the server role has no right to delete a transfer'
);

set local role authenticated;

select throws_ok(
  $$ update transfer set trf_confirmed_at = now() where trf_id = 'e1000000-0000-0000-0000-000000000002' $$,
  '42501', null,
  'a member changes a transfer only through the functions'
);

select throws_ok(
  $$
    insert into transfer (trf_group_id, trf_month, trf_debtor_id, trf_creditor_id, trf_amount_cents)
    values ('aaaaaaaa-0000-0000-0000-000000000001', '2025-11-01', 'a0000000-0000-0000-0000-000000000004', 'a0000000-0000-0000-0000-000000000003', 100)
  $$,
  '42501', null,
  'a member writes no transfer'
);

-- ---------------------------------------------------------------------------
-- Deleted accounts: Erin and Henri are gone
-- ---------------------------------------------------------------------------
reset role;

delete from auth.users
  where id in ('55555555-5555-5555-5555-555555555555', '88888888-8888-8888-8888-888888888888');

set local role authenticated;

select lives_ok(
  $$ select public.declare_payment('e1000000-0000-0000-0000-000000000005') $$,
  'Bob declares a payment to a deleted account'
);

reset role;

select results_eq(
  $$
    select s.status, p.amount_cents, p.author_id
      from transfer_status s
      join payment p on p.transfer_id = s.id
      where s.id = 'e1000000-0000-0000-0000-000000000005'
  $$,
  $$ values ('CONFIRMED', 150, 'a0000000-0000-0000-0000-000000000002'::uuid) $$,
  'the declaration settles it: nobody is left to confirm'
);

select private.settle_orphan_transfers();

select results_eq(
  $$
    select right(id::text, 1), status from transfer_status
    where right(id::text, 1) in ('2', '3', '6', '7', '8')
    order by id
  $$,
  $$ values ('2', 'TO_PAY'), ('3', 'TO_PAY'), ('6', 'CONFIRMED'), ('7', 'CONFIRMED'), ('8', 'TO_PAY') $$,
  'the server settles what was declared before the deletion, or lost both its people, and nothing else'
);

select results_eq(
  $$
    select right(transfer_id::text, 1), amount_cents, author_id from payment
    where right(transfer_id::text, 1) in ('6', '7')
    order by transfer_id
  $$,
  $$ values ('6', 120, null::uuid), ('7', 90, null::uuid) $$,
  'what the server settles has no author'
);

select private.settle_orphan_transfers();

select results_eq(
  $$ select count(*)::integer from payment $$,
  $$ values (4) $$,
  'settling again books nothing more'
);

set local role authenticated;
set local request.jwt.claim.sub to '11111111-1111-1111-1111-111111111111';
set local request.jwt.claims to '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select results_eq(
  $$ select debtor_name from my_closed_transfer where transfer_id = 'e1000000-0000-0000-0000-000000000008' $$,
  $$ values (null::text) $$,
  'a deleted account has no first name left'
);

select lives_ok(
  $$ select public.confirm_payment('e1000000-0000-0000-0000-000000000008') $$,
  'a creditor still confirms the payment of a deleted account'
);

-- ---------------------------------------------------------------------------
-- An unsettled month leaves the list once everything is confirmed
-- ---------------------------------------------------------------------------
select lives_ok(
  $$ select public.confirm_payment('e1000000-0000-0000-0000-000000000003') $$,
  'Alice confirms the last transfer of October'
);

select results_eq(
  $$ select month from public.list_my_closed_months() $$,
  $$ values ('2025-11-01'::date) $$,
  'a settled month leaves the list, but for the last closed one'
);

-- ---------------------------------------------------------------------------
-- An anonymous client
-- ---------------------------------------------------------------------------
set local role anon;

select throws_ok(
  $$ select * from transfer $$,
  '42501', null,
  'an anonymous client reads no transfer'
);

select throws_ok(
  $$ select * from public.list_my_closed_months() $$,
  '42501', null,
  'nor any closed month'
);

select throws_ok(
  $$ select public.confirm_payment('e1000000-0000-0000-0000-000000000002') $$,
  '42501', null,
  'nor confirms a payment'
);

select * from finish();
rollback;
