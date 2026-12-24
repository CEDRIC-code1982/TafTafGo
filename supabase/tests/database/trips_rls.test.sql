-- Group isolation of trips and organizations: a member reads the trips of their
-- groups and the organizations above them, a former member and a user without
-- group read nothing, an anonymous client reads nothing, and the app writes
-- nothing directly.
begin;
create extension if not exists pgtap with schema extensions;

select plan(25);

-- Fixtures, written as the table owner: group A (Alice, Bob, Chloé who left)
-- in organization Nord, group B (David) in organization Sud, Eve belongs to no group.
insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'alice@exemple.fr'),
  ('22222222-2222-2222-2222-222222222222', 'bob@exemple.fr'),
  ('33333333-3333-3333-3333-333333333333', 'chloe@exemple.fr'),
  ('44444444-4444-4444-4444-444444444444', 'david@exemple.fr'),
  ('55555555-5555-5555-5555-555555555555', 'eve@exemple.fr');

insert into organization (org_id, org_name) values
  ('0a000000-0000-0000-0000-000000000001', 'Site Nord'),
  ('0b000000-0000-0000-0000-000000000001', 'Site Sud');

insert into carpool_group (cpg_id, cpg_name, cpg_organization_id) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'Groupe A', '0a000000-0000-0000-0000-000000000001'),
  ('bbbbbbbb-0000-0000-0000-000000000001', 'Groupe B', '0b000000-0000-0000-0000-000000000001');

insert into member (mbr_id, mbr_group_id, mbr_user_id, mbr_role, mbr_joined_at, mbr_left_at) values
  ('a0000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'ADMIN', '2026-09-01', null),
  ('a0000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'MEMBER', '2026-09-01', null),
  ('a0000000-0000-0000-0000-000000000003', 'aaaaaaaa-0000-0000-0000-000000000001', '33333333-3333-3333-3333-333333333333', 'MEMBER', '2026-09-01', '2026-11-30'),
  ('b0000000-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000001', '44444444-4444-4444-4444-444444444444', 'ADMIN', '2026-09-01', null);

insert into trip (trp_id, trp_group_id, trp_driver_id, trp_date, trp_price_cents, trp_seats, trp_departure_time, trp_return_time) values
  ('c1000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', '2026-11-16', 800, 3, '08:00', '18:00'),
  ('c2000000-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000001', '2026-11-16', 600, 3, '08:00', '18:00');

insert into trip_member (tmb_trip_id, tmb_group_id, tmb_member_id) values
  ('c1000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002'),
  ('c1000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000003');

-- Bob, active member of group A.
set local role authenticated;
set local request.jwt.claim.sub to '22222222-2222-2222-2222-222222222222';
set local request.jwt.claims to '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';

select results_eq(
  $$ select trp_id from trip $$,
  $$ values ('c1000000-0000-0000-0000-000000000001'::uuid) $$,
  'a member reads the trips of their group, and no other'
);

select results_eq(
  $$ select tmb_member_id from trip_member order by tmb_member_id $$,
  $$ values ('a0000000-0000-0000-0000-000000000002'::uuid), ('a0000000-0000-0000-0000-000000000003'::uuid) $$,
  'a member reads the passengers of the trips of their group, former members included'
);

select results_eq(
  $$ select org_name from organization $$,
  $$ values ('Site Nord') $$,
  'a member reads the organization of their group, and no other'
);

select throws_ok(
  $$
    insert into trip (trp_group_id, trp_driver_id, trp_date, trp_price_cents, trp_seats)
    values ('aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', '2026-11-17', 800, 3)
  $$,
  '42501', null,
  'the app cannot write a trip directly'
);

select throws_ok(
  $$ update trip set trp_price_cents = 100 $$,
  '42501', null,
  'the app cannot change the price of a trip directly'
);

select throws_ok(
  $$ delete from trip $$,
  '42501', null,
  'the app cannot delete a trip directly'
);

select throws_ok(
  $$
    insert into trip_member (tmb_trip_id, tmb_group_id, tmb_member_id)
    values ('c1000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001')
  $$,
  '42501', null,
  'the app cannot add a passenger directly, past the seat check'
);

select throws_ok(
  $$ delete from trip_member $$,
  '42501', null,
  'the app cannot remove a passenger directly'
);

select throws_ok(
  $$ insert into organization (org_name) values ('Site Est') $$,
  '42501', null,
  'the app cannot create an organization'
);

select throws_ok(
  $$ update carpool_group set cpg_organization_id = '0b000000-0000-0000-0000-000000000001' $$,
  '42501', null,
  'the app cannot move a group to another organization'
);

-- Chloé left group A.
set local request.jwt.claim.sub to '33333333-3333-3333-3333-333333333333';
set local request.jwt.claims to '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';

select is_empty($$ select 1 from trip $$, 'a former member reads no trip of the group');
select is_empty($$ select 1 from trip_member $$, 'a former member reads no passenger of the group');
select is_empty($$ select 1 from organization $$, 'a former member reads no organization');

-- David, member of group B.
set local request.jwt.claim.sub to '44444444-4444-4444-4444-444444444444';
set local request.jwt.claims to '{"sub":"44444444-4444-4444-4444-444444444444","role":"authenticated"}';

select results_eq(
  $$ select trp_id from trip $$,
  $$ values ('c2000000-0000-0000-0000-000000000001'::uuid) $$,
  'a member of another group reads their own trips only'
);
select is_empty($$ select 1 from trip_member $$, 'a member of another group reads no passenger of group A');
select results_eq(
  $$ select org_name from organization $$,
  $$ values ('Site Sud') $$,
  'a member of another group reads their own organization only'
);

-- Eve belongs to no group.
set local request.jwt.claim.sub to '55555555-5555-5555-5555-555555555555';
set local request.jwt.claims to '{"sub":"55555555-5555-5555-5555-555555555555","role":"authenticated"}';

select is_empty($$ select 1 from trip $$, 'a user without group reads no trip');
select is_empty($$ select 1 from organization $$, 'a user without group reads no organization');

-- Anonymous client: no right at all on these tables.
reset role;
set local role anon;

select throws_ok($$ select 1 from trip $$, '42501', null, 'an anonymous client reads no trip');
select throws_ok($$ select 1 from trip_member $$, '42501', null, 'an anonymous client reads no passenger');
select throws_ok($$ select 1 from organization $$, '42501', null, 'an anonymous client reads no organization');

-- Constraints that hold even for the server.
reset role;

select throws_ok(
  $$ insert into organization (org_name) values ('') $$,
  '23514', null,
  'an organization has a name'
);

select throws_ok(
  $$ insert into organization (org_name) values (' Site Est ') $$,
  '23514', null,
  'the name of an organization is stored trimmed'
);

select throws_ok(
  $$ delete from organization where org_id = '0a000000-0000-0000-0000-000000000001' $$,
  '23503', null,
  'an organization that still has groups cannot be deleted'
);

select lives_ok(
  $$ insert into carpool_group (cpg_name) values ('Groupe sans organisation') $$,
  'a group belongs to no organization by default'
);

select * from finish();
rollback;
