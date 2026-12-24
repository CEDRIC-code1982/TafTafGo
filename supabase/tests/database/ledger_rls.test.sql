-- Group isolation of the ledger tables and balance views: a member of group A
-- reads only group A, a former member and a user without group read nothing,
-- an anonymous client reads nothing, and the app writes nothing directly.
begin;
create extension if not exists pgtap with schema extensions;

select plan(29);

-- Fixtures, written as the table owner: group A (Alice, Bob, Chloé who left),
-- group B (David, Frank), Eve belongs to no group.
insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'alice@exemple.fr'),
  ('22222222-2222-2222-2222-222222222222', 'bob@exemple.fr'),
  ('33333333-3333-3333-3333-333333333333', 'chloe@exemple.fr'),
  ('44444444-4444-4444-4444-444444444444', 'david@exemple.fr'),
  ('55555555-5555-5555-5555-555555555555', 'eve@exemple.fr'),
  ('66666666-6666-6666-6666-666666666666', 'frank@exemple.fr');

insert into carpool_group (cpg_id, cpg_name) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'Groupe A'),
  ('bbbbbbbb-0000-0000-0000-000000000001', 'Groupe B');

insert into member (mbr_id, mbr_group_id, mbr_user_id, mbr_role, mbr_joined_at, mbr_left_at) values
  ('a0000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'ADMIN', '2026-09-01', null),
  ('a0000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'MEMBER', '2026-09-01', null),
  ('a0000000-0000-0000-0000-000000000003', 'aaaaaaaa-0000-0000-0000-000000000001', '33333333-3333-3333-3333-333333333333', 'MEMBER', '2026-09-01', '2026-11-30'),
  ('b0000000-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000001', '44444444-4444-4444-4444-444444444444', 'ADMIN', '2026-09-01', null),
  ('b0000000-0000-0000-0000-000000000002', 'bbbbbbbb-0000-0000-0000-000000000001', '66666666-6666-6666-6666-666666666666', 'MEMBER', '2026-09-01', null);

insert into ledger_entry (lge_group_id, lge_debtor_id, lge_creditor_id, lge_amount_cents, lge_kind, lge_origin_id, lge_month) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001', 267, 'TRIP_SHARE', 'c0000000-0000-0000-0000-000000000001', '2026-10-01'),
  ('aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000001', 267, 'TRIP_SHARE', 'c0000000-0000-0000-0000-000000000001', '2026-10-01'),
  ('bbbbbbbb-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000001', 150, 'TRIP_SHARE', 'c0000000-0000-0000-0000-000000000002', '2026-10-01');

insert into month_closing (mcl_group_id, mcl_month) values
  ('aaaaaaaa-0000-0000-0000-000000000001', '2026-10-01'),
  ('bbbbbbbb-0000-0000-0000-000000000001', '2026-10-01');

-- Bob, active member of group A.
set local role authenticated;
set local request.jwt.claim.sub to '22222222-2222-2222-2222-222222222222';
set local request.jwt.claims to '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';

select results_eq(
  $$ select cpg_id from carpool_group $$,
  $$ values ('aaaaaaaa-0000-0000-0000-000000000001'::uuid) $$,
  'a member reads their own group only'
);

select is(
  (select count(*)::int from member),
  3,
  'a member reads the members of their group only, former members included'
);

select is(
  (select count(*)::int from ledger_entry),
  2,
  'a member reads the ledger of their group'
);

select is_empty(
  $$ select 1 from ledger_entry where lge_group_id <> 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  'a member reads no ledger entry of another group'
);

select is_empty(
  $$ select 1 from month_closing where mcl_group_id <> 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  'a member reads no closing of another group'
);

select is_empty(
  $$ select 1 from member_month_balance where mmb_group_id <> 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  'a member reads no monthly balance of another group'
);

select is_empty(
  $$ select 1 from member_balance where mbb_group_id <> 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  'a member reads no balance of another group'
);

select is(
  (select mbb_net_cents from member_balance where mbb_member_id = 'a0000000-0000-0000-0000-000000000001'),
  534::bigint,
  'a member reads the balances of their group'
);

select throws_ok(
  $$
    insert into ledger_entry (lge_group_id, lge_debtor_id, lge_creditor_id, lge_amount_cents, lge_kind, lge_origin_id, lge_month)
    values ('aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', 100, 'TRIP_SHARE', 'c0000000-0000-0000-0000-000000000003', '2026-11-01')
  $$,
  '42501', null,
  'the app cannot write a ledger entry directly'
);

select throws_ok(
  $$ update ledger_entry set lge_amount_cents = 1 $$,
  '42501', null,
  'the app cannot update a ledger entry'
);

select throws_ok(
  $$ delete from ledger_entry $$,
  '42501', null,
  'the app cannot delete a ledger entry'
);

select throws_ok(
  $$ insert into month_closing (mcl_group_id, mcl_month) values ('aaaaaaaa-0000-0000-0000-000000000001', '2026-11-01') $$,
  '42501', null,
  'the app cannot close a month'
);

select throws_ok(
  $$ update member set mbr_role = 'ADMIN' $$,
  '42501', null,
  'the app cannot change a role'
);

select throws_ok(
  $$ insert into carpool_group (cpg_name) values ('Groupe C') $$,
  '42501', null,
  'the app cannot create a group directly'
);

-- David, active member of group B.
set local request.jwt.claim.sub to '44444444-4444-4444-4444-444444444444';
set local request.jwt.claims to '{"sub":"44444444-4444-4444-4444-444444444444","role":"authenticated"}';

select results_eq(
  $$ select cpg_id from carpool_group $$,
  $$ values ('bbbbbbbb-0000-0000-0000-000000000001'::uuid) $$,
  'a member of group B reads group B only'
);

select is_empty(
  $$ select 1 from ledger_entry where lge_group_id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  'a member of group B reads no ledger entry of group A'
);

select is_empty(
  $$ select 1 from member where mbr_group_id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  'a member of group B reads no member of group A'
);

-- Chloé left group A: she reads nothing of it anymore.
set local request.jwt.claim.sub to '33333333-3333-3333-3333-333333333333';
set local request.jwt.claims to '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';

select is_empty($$ select 1 from carpool_group $$, 'a former member reads no group');
select is_empty($$ select 1 from ledger_entry $$, 'a former member reads no ledger entry');
select is_empty($$ select 1 from member_balance $$, 'a former member reads no balance');

-- Eve belongs to no group.
set local request.jwt.claim.sub to '55555555-5555-5555-5555-555555555555';
set local request.jwt.claims to '{"sub":"55555555-5555-5555-5555-555555555555","role":"authenticated"}';

select is_empty($$ select 1 from carpool_group $$, 'a user without group reads no group');
select is_empty($$ select 1 from member $$, 'a user without group reads no member');
select is_empty($$ select 1 from ledger_entry $$, 'a user without group reads no ledger entry');

-- Anonymous client: no right at all on these tables and views.
reset role;
set local role anon;

select throws_ok($$ select 1 from carpool_group $$, '42501', null, 'an anonymous client reads no group');
select throws_ok($$ select 1 from member $$, '42501', null, 'an anonymous client reads no member');
select throws_ok($$ select 1 from ledger_entry $$, '42501', null, 'an anonymous client reads no ledger entry');
select throws_ok($$ select 1 from month_closing $$, '42501', null, 'an anonymous client reads no closing');
select throws_ok($$ select 1 from member_month_balance $$, '42501', null, 'an anonymous client reads no monthly balance');
select throws_ok($$ select 1 from member_balance $$, '42501', null, 'an anonymous client reads no balance');

select * from finish();
rollback;
