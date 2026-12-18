-- Group isolation of profiles and invitation codes: a member reads the profiles
-- of the people of their groups and the codes of their groups only, a former
-- member and a user without group read their own profile only, an anonymous
-- client reads nothing, and the app writes nothing directly.
begin;
create extension if not exists pgtap with schema extensions;

select plan(17);

-- Fixtures, written as the table owner: group A (Alice, Bob, Chloé who left),
-- group B (David), Eve belongs to no group.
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
  ('44444444-4444-4444-4444-444444444444', 'David'),
  ('55555555-5555-5555-5555-555555555555', 'Eve');

insert into carpool_group (cpg_id, cpg_name) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'Groupe A'),
  ('bbbbbbbb-0000-0000-0000-000000000001', 'Groupe B');

insert into member (mbr_id, mbr_group_id, mbr_user_id, mbr_role, mbr_joined_at, mbr_left_at) values
  ('a0000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'ADMIN', '2026-09-01', null),
  ('a0000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'MEMBER', '2026-09-01', null),
  ('a0000000-0000-0000-0000-000000000003', 'aaaaaaaa-0000-0000-0000-000000000001', '33333333-3333-3333-3333-333333333333', 'MEMBER', '2026-09-01', '2026-11-30'),
  ('b0000000-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000001', '44444444-4444-4444-4444-444444444444', 'ADMIN', '2026-09-01', null);

insert into invitation_code (icd_group_id, icd_code, icd_created_by, icd_expires_at) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'K7QM4XRP', 'a0000000-0000-0000-0000-000000000001', now() + interval '7 days'),
  ('bbbbbbbb-0000-0000-0000-000000000001', 'B2B2B2B2', 'b0000000-0000-0000-0000-000000000001', now() + interval '7 days');

insert into private.join_attempt (jat_user_id, jat_device_id, jat_succeeded) values
  ('55555555-5555-5555-5555-555555555555', 'd0000000-0000-0000-0000-000000000005', false);

-- Bob, active member of group A.
set local role authenticated;
set local request.jwt.claim.sub to '22222222-2222-2222-2222-222222222222';
set local request.jwt.claims to '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';

select results_eq(
  $$ select prf_first_name from profile order by prf_first_name $$,
  $$ values ('Alice'), ('Bob'), ('Chloé') $$,
  'a member reads the profiles of the people of their group, former members included'
);

select results_eq(
  $$ select icd_code from invitation_code $$,
  $$ values ('K7QM4XRP') $$,
  'a member who is not admin reads the code of their group, and no other'
);

select throws_ok(
  $$ update profile set prf_first_name = 'Robert' where prf_user_id = '22222222-2222-2222-2222-222222222222' $$,
  '42501', null,
  'a user cannot write their profile directly'
);

select throws_ok(
  $$ insert into profile (prf_user_id, prf_first_name) values ('22222222-2222-2222-2222-222222222222', 'Bob') $$,
  '42501', null,
  'a user cannot insert a profile directly'
);

select throws_ok(
  $$ delete from profile $$,
  '42501', null,
  'a user cannot delete a profile'
);

select throws_ok(
  $$ insert into invitation_code (icd_group_id, icd_code, icd_created_by, icd_expires_at)
     values ('aaaaaaaa-0000-0000-0000-000000000001', 'ZZZZZZZZ', 'a0000000-0000-0000-0000-000000000002', now() + interval '1 day') $$,
  '42501', null,
  'a member cannot create a code directly'
);

select throws_ok(
  $$ update invitation_code set icd_revoked_at = now() $$,
  '42501', null,
  'a member cannot revoke a code directly'
);

select throws_ok(
  $$ select * from private.join_attempt $$,
  '42501', null,
  'the attempts log is out of reach of the app'
);

-- David, admin of group B.
set local request.jwt.claim.sub to '44444444-4444-4444-4444-444444444444';
set local request.jwt.claims to '{"sub":"44444444-4444-4444-4444-444444444444","role":"authenticated"}';

select results_eq(
  $$ select prf_first_name from profile $$,
  $$ values ('David') $$,
  'a member of another group reads none of the profiles of group A'
);

select results_eq(
  $$ select icd_code from invitation_code $$,
  $$ values ('B2B2B2B2') $$,
  'a member of another group reads none of the codes of group A'
);

-- Chloé, former member of group A.
set local request.jwt.claim.sub to '33333333-3333-3333-3333-333333333333';
set local request.jwt.claims to '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';

select results_eq(
  $$ select prf_first_name from profile $$,
  $$ values ('Chloé') $$,
  'a former member reads only their own profile'
);

select is_empty(
  $$ select icd_code from invitation_code $$,
  'a former member reads no code of the group they left'
);

-- Eve, in no group.
set local request.jwt.claim.sub to '55555555-5555-5555-5555-555555555555';
set local request.jwt.claims to '{"sub":"55555555-5555-5555-5555-555555555555","role":"authenticated"}';

select results_eq(
  $$ select prf_first_name from profile $$,
  $$ values ('Eve') $$,
  'a user without group reads only their own profile'
);

select is_empty(
  $$ select icd_code from invitation_code $$,
  'a user without group reads no code'
);

-- Anonymous client.
set local role anon;

select throws_ok(
  $$ select * from profile $$,
  '42501', null,
  'an anonymous client reads no profile'
);

select throws_ok(
  $$ select * from invitation_code $$,
  '42501', null,
  'an anonymous client reads no code'
);

select throws_ok(
  $$ select public.set_profile('Anonyme') $$,
  '42501', null,
  'an anonymous client cannot set a profile'
);

select * from finish();
rollback;
