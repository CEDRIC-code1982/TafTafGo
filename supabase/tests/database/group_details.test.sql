-- get_group_details: a current member reads the members of their group and the
-- invitation code that was not replaced, expired or not; a user of another group
-- and a former member read nothing, and an anonymous client cannot call it.
begin;
create extension if not exists pgtap with schema extensions;

select plan(12);

-- Fixtures, written as the table owner: Alice admin of group A; Bob member of
-- group A; Chloé left group A; someone of group A deleted their account; David
-- admin of group B, whose code has expired; Eve admin of group C, without a code.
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
  ('bbbbbbbb-0000-0000-0000-000000000001', 'Groupe B'),
  ('cccccccc-0000-0000-0000-000000000001', 'Groupe C');

insert into member (mbr_id, mbr_group_id, mbr_user_id, mbr_role, mbr_joined_at, mbr_left_at) values
  ('a0000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'ADMIN', '2026-09-01', null),
  ('a0000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'MEMBER', '2026-09-02', null),
  ('a0000000-0000-0000-0000-000000000003', 'aaaaaaaa-0000-0000-0000-000000000001', '33333333-3333-3333-3333-333333333333', 'MEMBER', '2026-09-03', '2026-11-30'),
  ('a0000000-0000-0000-0000-000000000004', 'aaaaaaaa-0000-0000-0000-000000000001', null, 'MEMBER', '2026-09-04', null),
  ('b0000000-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000001', '44444444-4444-4444-4444-444444444444', 'ADMIN', '2026-09-01', null),
  ('c0000000-0000-0000-0000-000000000001', 'cccccccc-0000-0000-0000-000000000001', '55555555-5555-5555-5555-555555555555', 'ADMIN', '2026-09-01', null);

insert into invitation_code (icd_group_id, icd_code, icd_created_by, icd_created_at, icd_expires_at, icd_revoked_at) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'AAAA2222', 'a0000000-0000-0000-0000-000000000001', now() - interval '2 days', now() + interval '5 days', now() - interval '1 day'),
  ('aaaaaaaa-0000-0000-0000-000000000001', 'AAAA3333', 'a0000000-0000-0000-0000-000000000001', now() - interval '1 day', now() + interval '6 days', null),
  ('bbbbbbbb-0000-0000-0000-000000000001', 'BBBB2222', 'b0000000-0000-0000-0000-000000000001', now() - interval '9 days', now() - interval '2 days', null);

-- Bob, a member who is not the admin.
set local role authenticated;
set local request.jwt.claim.sub to '22222222-2222-2222-2222-222222222222';
set local request.jwt.claims to '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';

select results_eq(
  $$ select group_id, group_name from public.get_group_details('aaaaaaaa-0000-0000-0000-000000000001') $$,
  $$ values ('aaaaaaaa-0000-0000-0000-000000000001'::uuid, 'Groupe A') $$,
  'a member reads their group'
);

select results_eq(
  $$
    select m ->> 'member_id', m ->> 'first_name', m ->> 'member_role', (m ->> 'is_me')::boolean
    from public.get_group_details('aaaaaaaa-0000-0000-0000-000000000001') d
    cross join lateral jsonb_array_elements(d.members) with ordinality as e (m, position)
    order by e.position
  $$,
  $$
    values
      ('a0000000-0000-0000-0000-000000000001', 'Alice', 'ADMIN', false),
      ('a0000000-0000-0000-0000-000000000002', 'Bob', 'MEMBER', true),
      ('a0000000-0000-0000-0000-000000000004', null, 'MEMBER', false)
  $$,
  'a member reads the current members, without the one who left, and a deleted account has no name'
);

select results_eq(
  $$ select invitation_code, invitation_expires_at > now() from public.get_group_details('aaaaaaaa-0000-0000-0000-000000000001') $$,
  $$ values ('AAAA3333', true) $$,
  'every member reads the current code, not the one it replaced'
);

select is_empty(
  $$ select * from public.get_group_details('bbbbbbbb-0000-0000-0000-000000000001') $$,
  'a user of another group reads nothing'
);

select throws_ok(
  $$ select * from public.regenerate_invitation_code('aaaaaaaa-0000-0000-0000-000000000001') $$,
  'P0001', 'NOT_ADMIN',
  'a member who is not the admin cannot replace the code'
);

-- David, whose code has expired.
set local request.jwt.claim.sub to '44444444-4444-4444-4444-444444444444';
set local request.jwt.claims to '{"sub":"44444444-4444-4444-4444-444444444444","role":"authenticated"}';

select results_eq(
  $$ select invitation_code, invitation_expires_at < now() from public.get_group_details('bbbbbbbb-0000-0000-0000-000000000001') $$,
  $$ values ('BBBB2222', true) $$,
  'an expired code comes back with the date it stopped working'
);

select lives_ok(
  $$ select * from public.regenerate_invitation_code('bbbbbbbb-0000-0000-0000-000000000001') $$,
  'the admin replaces the expired code'
);

select results_eq(
  $$ select invitation_code <> 'BBBB2222', invitation_expires_at > now() from public.get_group_details('bbbbbbbb-0000-0000-0000-000000000001') $$,
  $$ values (true, true) $$,
  'the new code is read at once, and only that one'
);

-- Eve, whose group has no code.
set local request.jwt.claim.sub to '55555555-5555-5555-5555-555555555555';
set local request.jwt.claims to '{"sub":"55555555-5555-5555-5555-555555555555","role":"authenticated"}';

select results_eq(
  $$ select group_name, invitation_code, invitation_expires_at from public.get_group_details('cccccccc-0000-0000-0000-000000000001') $$,
  $$ values ('Groupe C', null::text, null::timestamptz) $$,
  'a group without a code still shows'
);

-- Chloé, former member of group A.
set local request.jwt.claim.sub to '33333333-3333-3333-3333-333333333333';
set local request.jwt.claims to '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';

select is_empty(
  $$ select * from public.get_group_details('aaaaaaaa-0000-0000-0000-000000000001') $$,
  'a former member reads nothing of the group they left'
);

select is_empty(
  $$ select * from public.get_group_details('dddddddd-0000-0000-0000-000000000001') $$,
  'an unknown group gives no row'
);

-- An anonymous client.
set local role anon;

select throws_ok(
  $$ select * from public.get_group_details('aaaaaaaa-0000-0000-0000-000000000001') $$,
  '42501', null,
  'an anonymous client cannot read a group'
);

select * from finish();
rollback;
