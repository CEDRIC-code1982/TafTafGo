-- Reads of the signed-in user: get_my_profile returns their own profile only,
-- list_my_groups their current groups only, with their role and the number of
-- current members; another user sees none of it and an anonymous client cannot
-- call either function.
begin;
create extension if not exists pgtap with schema extensions;

select plan(9);

-- Fixtures, written as the table owner: Alice admin of group A and member of
-- group C, which she joined later; Bob member of group A; Chloé left group A;
-- David admin of group B; Eve has no profile and no group.
insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'alice@exemple.fr'),
  ('22222222-2222-2222-2222-222222222222', 'bob@exemple.fr'),
  ('33333333-3333-3333-3333-333333333333', 'chloe@exemple.fr'),
  ('44444444-4444-4444-4444-444444444444', 'david@exemple.fr'),
  ('55555555-5555-5555-5555-555555555555', 'eve@exemple.fr');

insert into profile (prf_user_id, prf_first_name) values
  ('11111111-1111-1111-1111-111111111111', 'Alice'),
  ('22222222-2222-2222-2222-222222222222', 'Bob'),
  ('33333333-3333-3333-3333-333333333333', 'Chloé'),
  ('44444444-4444-4444-4444-444444444444', 'David');

insert into carpool_group (cpg_id, cpg_name) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'Groupe A'),
  ('bbbbbbbb-0000-0000-0000-000000000001', 'Groupe B'),
  ('cccccccc-0000-0000-0000-000000000001', 'Groupe C');

insert into member (mbr_id, mbr_group_id, mbr_user_id, mbr_role, mbr_joined_at, mbr_left_at) values
  ('a0000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'ADMIN', '2026-09-01', null),
  ('a0000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'MEMBER', '2026-09-02', null),
  ('a0000000-0000-0000-0000-000000000003', 'aaaaaaaa-0000-0000-0000-000000000001', '33333333-3333-3333-3333-333333333333', 'MEMBER', '2026-09-03', '2026-11-30'),
  ('b0000000-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000001', '44444444-4444-4444-4444-444444444444', 'ADMIN', '2026-09-01', null),
  ('c0000000-0000-0000-0000-000000000001', 'cccccccc-0000-0000-0000-000000000001', '44444444-4444-4444-4444-444444444444', 'ADMIN', '2026-09-01', null),
  ('c0000000-0000-0000-0000-000000000002', 'cccccccc-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'MEMBER', '2026-10-01', null);

-- Alice.
set local role authenticated;
set local request.jwt.claim.sub to '11111111-1111-1111-1111-111111111111';
set local request.jwt.claims to '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select results_eq(
  $$ select first_name from public.get_my_profile() $$,
  $$ values ('Alice') $$,
  'a user reads their own profile, and no profile of their group'
);

select results_eq(
  $$ select group_name, member_role, member_count from public.list_my_groups() $$,
  $$ values ('Groupe A', 'ADMIN', 2), ('Groupe C', 'MEMBER', 2) $$,
  'a user lists their current groups, oldest membership first, counting current members only'
);

-- David, who shares group C with Alice.
set local request.jwt.claim.sub to '44444444-4444-4444-4444-444444444444';
set local request.jwt.claims to '{"sub":"44444444-4444-4444-4444-444444444444","role":"authenticated"}';

select results_eq(
  $$ select group_name from public.list_my_groups() $$,
  $$ values ('Groupe B'), ('Groupe C') $$,
  'a user of another group does not list group A'
);

-- Chloé, former member of group A.
set local request.jwt.claim.sub to '33333333-3333-3333-3333-333333333333';
set local request.jwt.claims to '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';

select is_empty(
  $$ select * from public.list_my_groups() $$,
  'a former member does not list the group they left'
);

select results_eq(
  $$ select first_name from public.get_my_profile() $$,
  $$ values ('Chloé') $$,
  'a former member still reads their own profile'
);

-- Eve, without profile nor group.
set local request.jwt.claim.sub to '55555555-5555-5555-5555-555555555555';
set local request.jwt.claims to '{"sub":"55555555-5555-5555-5555-555555555555","role":"authenticated"}';

select is_empty(
  $$ select * from public.get_my_profile() $$,
  'a user without first name gets no profile row'
);

select is_empty(
  $$ select * from public.list_my_groups() $$,
  'a user without group lists no group'
);

-- Anonymous client.
set local role anon;

select throws_ok(
  $$ select * from public.get_my_profile() $$,
  '42501', null,
  'an anonymous client cannot read a profile'
);

select throws_ok(
  $$ select * from public.list_my_groups() $$,
  '42501', null,
  'an anonymous client cannot list groups'
);

select * from finish();
rollback;
