-- Profiles, group creation, invitation codes, attempt limits and joins, through
-- the server functions the app calls.
begin;
create extension if not exists pgtap with schema extensions;

select plan(48);

-- Fixtures, written as the table owner.
-- Group A: Alice (admin), Bob, Chloé, Gina, Harry who left. Group B: David (admin),
-- with an expired code. Group C: 50 members, full. Eve, Frank, Ivan and Walter
-- belong to no group; Frank and Walter have no profile.
insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'alice@exemple.fr'),
  ('22222222-2222-2222-2222-222222222222', 'bob@exemple.fr'),
  ('33333333-3333-3333-3333-333333333333', 'chloe@exemple.fr'),
  ('44444444-4444-4444-4444-444444444444', 'david@exemple.fr'),
  ('55555555-5555-5555-5555-555555555555', 'eve@exemple.fr'),
  ('66666666-6666-6666-6666-666666666666', 'frank@exemple.fr'),
  ('77777777-7777-7777-7777-777777777777', 'gina@exemple.fr'),
  ('88888888-8888-8888-8888-888888888888', 'harry@exemple.fr'),
  ('99999999-9999-9999-9999-999999999999', 'ivan@exemple.fr'),
  ('70707070-7070-7070-7070-707070707070', 'walter@exemple.fr');

insert into auth.users (id, email)
  select ('00000000-0000-0000-0000-' || lpad(i::text, 12, '0'))::uuid, 'membre' || i || '@exemple.fr'
  from generate_series(1, 50) i;

insert into profile (prf_user_id, prf_first_name) values
  ('11111111-1111-1111-1111-111111111111', 'Alice'),
  ('22222222-2222-2222-2222-222222222222', 'Bob'),
  ('33333333-3333-3333-3333-333333333333', 'Chloé'),
  ('44444444-4444-4444-4444-444444444444', 'David'),
  ('55555555-5555-5555-5555-555555555555', 'Eve'),
  ('77777777-7777-7777-7777-777777777777', 'Gina'),
  ('88888888-8888-8888-8888-888888888888', 'Harry'),
  ('99999999-9999-9999-9999-999999999999', 'Ivan');

insert into carpool_group (cpg_id, cpg_name) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'Groupe A'),
  ('bbbbbbbb-0000-0000-0000-000000000001', 'Groupe B'),
  ('cccccccc-0000-0000-0000-000000000001', 'Groupe C');

insert into member (mbr_id, mbr_group_id, mbr_user_id, mbr_role, mbr_joined_at, mbr_left_at) values
  ('a0000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'ADMIN', '2026-09-01', null),
  ('a0000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'MEMBER', '2026-09-02', null),
  ('a0000000-0000-0000-0000-000000000003', 'aaaaaaaa-0000-0000-0000-000000000001', '33333333-3333-3333-3333-333333333333', 'MEMBER', '2026-09-03', null),
  ('a0000000-0000-0000-0000-000000000004', 'aaaaaaaa-0000-0000-0000-000000000001', '77777777-7777-7777-7777-777777777777', 'MEMBER', '2026-09-04', null),
  ('a0000000-0000-0000-0000-000000000005', 'aaaaaaaa-0000-0000-0000-000000000001', '88888888-8888-8888-8888-888888888888', 'MEMBER', '2026-09-05', '2026-10-01'),
  ('b0000000-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000001', '44444444-4444-4444-4444-444444444444', 'ADMIN', '2026-09-01', null);

insert into member (mbr_group_id, mbr_user_id, mbr_role)
  select
    'cccccccc-0000-0000-0000-000000000001',
    ('00000000-0000-0000-0000-' || lpad(i::text, 12, '0'))::uuid,
    case when i = 1 then 'ADMIN' else 'MEMBER' end
  from generate_series(1, 50) i;

insert into invitation_code (icd_group_id, icd_code, icd_created_by, icd_created_at, icd_expires_at, icd_revoked_at) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'K7QM4XRP', 'a0000000-0000-0000-0000-000000000001', now(), now() + interval '7 days', null),
  ('aaaaaaaa-0000-0000-0000-000000000001', 'RVKD2345', 'a0000000-0000-0000-0000-000000000001', now() - interval '2 days', now() + interval '5 days', now() - interval '1 day'),
  ('bbbbbbbb-0000-0000-0000-000000000001', 'B2B2B2B2', 'b0000000-0000-0000-0000-000000000001', now() - interval '10 days', now() - interval '3 days', null);

insert into invitation_code (icd_group_id, icd_code, icd_created_by, icd_expires_at)
  select m.mbr_group_id, 'FVMM2345', m.mbr_id, now() + interval '7 days'
  from member m
  where m.mbr_group_id = 'cccccccc-0000-0000-0000-000000000001' and m.mbr_role = 'ADMIN';

-- ---------------------------------------------------------------------------
-- Profile: Frank, signed in, has none yet
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claim.sub to '66666666-6666-6666-6666-666666666666';
set local request.jwt.claims to '{"sub":"66666666-6666-6666-6666-666666666666","role":"authenticated"}';

select throws_ok(
  $$ select public.create_group('Covoit') $$,
  'P0001', 'PROFILE_REQUIRED',
  'creating a group requires a profile'
);

select throws_ok(
  $$ select public.join_group('K7QM4XRP', 'd0000000-0000-0000-0000-000000000006') $$,
  'P0001', 'PROFILE_REQUIRED',
  'joining a group requires a profile'
);

select throws_ok(
  $$ select public.set_profile('   ') $$,
  'P0001', 'INVALID_FIRST_NAME',
  'a blank first name is refused'
);

select lives_ok(
  $$ select public.set_profile('  Frank  ') $$,
  'a user sets their first name'
);

select is(
  (select prf_first_name from profile where prf_user_id = '66666666-6666-6666-6666-666666666666'),
  'Frank',
  'the first name is stored trimmed'
);

select lives_ok(
  $$ select public.set_profile('Franck') $$,
  'a user changes their first name'
);

select is(
  (select prf_first_name from profile where prf_user_id = '66666666-6666-6666-6666-666666666666'),
  'Franck',
  'the new first name replaces the previous one'
);

-- ---------------------------------------------------------------------------
-- Group creation: Alice
-- ---------------------------------------------------------------------------
set local request.jwt.claim.sub to '11111111-1111-1111-1111-111111111111';
set local request.jwt.claims to '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select matches(
  (select invitation_code from public.create_group('Covoit du bureau')),
  '^[2-9A-HJKMNP-Z]{8}$',
  'a new group comes with an 8-symbol invitation code'
);

select is(
  (
    select m.mbr_role from member m
    join carpool_group g on g.cpg_id = m.mbr_group_id
    where g.cpg_name = 'Covoit du bureau' and m.mbr_user_id = '11111111-1111-1111-1111-111111111111'
  ),
  'ADMIN',
  'the creator is the admin of the new group'
);

select is(
  (
    select c.icd_expires_at - c.icd_created_at from invitation_code c
    join carpool_group g on g.cpg_id = c.icd_group_id
    where g.cpg_name = 'Covoit du bureau'
  ),
  interval '7 days',
  'the first code expires after 7 days by default'
);

select throws_ok(
  $$ select public.create_group('Trop long', 31) $$,
  'P0001', 'INVALID_EXPIRY',
  'a code cannot last more than 30 days'
);

select throws_ok(
  $$ select public.create_group('   ') $$,
  'P0001', 'INVALID_GROUP_NAME',
  'a blank group name is refused'
);

select is(
  (select count(s.created) from (select public.create_group('Groupe ' || i) as created from generate_series(1, 3) i) s),
  3::bigint,
  'an account administers up to 5 groups'
);

select throws_ok(
  $$ select public.create_group('Groupe de trop') $$,
  'P0001', 'GROUP_LIMIT_REACHED',
  'an account cannot administer a sixth group'
);

-- ---------------------------------------------------------------------------
-- Code generator
-- ---------------------------------------------------------------------------
reset role;

select is(
  (
    select count(*) from generate_series(1, 500)
    where private.generate_invitation_code() !~ '^[2-9A-HJKMNP-Z]{8}$'
  ),
  0::bigint,
  'every generated code has 8 symbols of the alphabet without ambiguous characters'
);

select is(
  (
    select count(distinct s.symbol) from (
      select regexp_split_to_table(private.generate_invitation_code(), '') as symbol
      from generate_series(1, 500)
    ) s
  ),
  31::bigint,
  'the generator draws every one of the 31 symbols'
);

-- ---------------------------------------------------------------------------
-- Preview and attempt limits: Eve, on device 5
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claim.sub to '55555555-5555-5555-5555-555555555555';
set local request.jwt.claims to '{"sub":"55555555-5555-5555-5555-555555555555","role":"authenticated"}';

select results_eq(
  $$ select status, group_name, member_count, first_names from public.preview_group('k7qm-4xrp', 'd0000000-0000-0000-0000-000000000005') $$,
  $$ values ('OK'::text, 'Groupe A'::text, 4, array['Alice', 'Bob', 'Chloé']) $$,
  'a valid code, typed in lower case with its dash, shows the name, the active members count and 3 first names'
);

select results_eq(
  $$ select status, group_name from public.preview_group('ZZZZ-ZZZZ', 'd0000000-0000-0000-0000-000000000005') $$,
  $$ values ('INVALID_CODE'::text, null::text) $$,
  'an unknown code shows nothing of any group'
);

select is(
  (select status from public.preview_group('B2B2-B2B2', 'd0000000-0000-0000-0000-000000000005')),
  'INVALID_CODE',
  'an expired code is refused like an unknown one'
);

select is(
  (select status from public.preview_group('RVKD-2345', 'd0000000-0000-0000-0000-000000000005')),
  'INVALID_CODE',
  'a revoked code is refused like an unknown one'
);

select is(
  (select status from public.preview_group('nope', 'd0000000-0000-0000-0000-000000000005')),
  'INVALID_CODE',
  'a malformed code counts as a failure'
);

select is(
  (select status from public.preview_group('ZZZZ-ZZZ2', 'd0000000-0000-0000-0000-000000000005')),
  'INVALID_CODE',
  'the fifth failure is still answered'
);

select results_eq(
  $$ select status, retry_after_seconds from public.preview_group('K7QM-4XRP', 'd0000000-0000-0000-0000-000000000005') $$,
  $$ values ('TOO_MANY_ATTEMPTS'::text, 60) $$,
  'after 5 failures, even a valid code waits one minute'
);

select results_eq(
  $$ select status, group_id, retry_after_seconds from public.join_group('K7QM-4XRP', 'd0000000-0000-0000-0000-000000000005') $$,
  $$ values ('TOO_MANY_ATTEMPTS'::text, null::uuid, 60) $$,
  'joining is throttled like the preview'
);

-- Frank, on Eve's device, then on his own.
set local request.jwt.claim.sub to '66666666-6666-6666-6666-666666666666';
set local request.jwt.claims to '{"sub":"66666666-6666-6666-6666-666666666666","role":"authenticated"}';

select is(
  (select status from public.preview_group('K7QM-4XRP', 'd0000000-0000-0000-0000-000000000005')),
  'TOO_MANY_ATTEMPTS',
  'the limit also holds per device, whatever the account'
);

select is(
  (select status from public.preview_group('K7QM-4XRP', 'd0000000-0000-0000-0000-000000000006')),
  'OK',
  'another account on another device is not throttled'
);

reset role;

select results_eq(
  $$ select jat_user_id, jat_succeeded, count(*)::integer from private.join_attempt group by 1, 2 $$,
  $$ values ('55555555-5555-5555-5555-555555555555'::uuid, false, 5) $$,
  'every failure is logged, and neither a throttled call nor a preview of a valid code is'
);

-- ---------------------------------------------------------------------------
-- Waits: Walter's attempts, written directly
-- ---------------------------------------------------------------------------
insert into private.join_attempt (jat_user_id, jat_device_id, jat_succeeded, jat_created_at)
  select '70707070-7070-7070-7070-707070707070', 'd0000000-0000-0000-0000-000000000007', false, now() - interval '1 minute'
  from generate_series(1, 7);

select is(
  private.attempt_wait_seconds('70707070-7070-7070-7070-707070707070', false),
  180,
  'the seventh failure imposes 4 minutes, counted from the last failure'
);

insert into private.join_attempt (jat_user_id, jat_device_id, jat_succeeded, jat_created_at)
  select '70707070-7070-7070-7070-707070707070', 'd0000000-0000-0000-0000-000000000007', false, now() - interval '1 hour'
  from generate_series(1, 13);

select is(
  private.attempt_wait_seconds('70707070-7070-7070-7070-707070707070', false),
  86340,
  'the wait never exceeds 24 hours'
);

insert into private.join_attempt (jat_user_id, jat_device_id, jat_succeeded) values
  ('70707070-7070-7070-7070-707070707070', 'd0000000-0000-0000-0000-000000000007', true);

select is(
  private.attempt_wait_seconds('70707070-7070-7070-7070-707070707070', false),
  0,
  'a successful join restarts the count'
);

insert into private.join_attempt (jat_user_id, jat_device_id, jat_succeeded, jat_created_at)
  select '70707070-7070-7070-7070-707070707070', 'e0000000-0000-0000-0000-000000000001', false, now() - interval '25 hours'
  from generate_series(1, 6);
insert into private.join_attempt (jat_user_id, jat_device_id, jat_succeeded, jat_created_at)
  select '70707070-7070-7070-7070-707070707070', 'e0000000-0000-0000-0000-000000000001', false, now() - interval '30 seconds'
  from generate_series(1, 5);

select is(
  private.attempt_wait_seconds('e0000000-0000-0000-0000-000000000001', true),
  30,
  'failures followed by 24 hours without failure no longer count'
);

-- ---------------------------------------------------------------------------
-- Joins
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claim.sub to '22222222-2222-2222-2222-222222222222';
set local request.jwt.claims to '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';

select throws_ok(
  $$ select public.join_group('K7QM-4XRP', 'd0000000-0000-0000-0000-000000000002') $$,
  'P0001', 'ALREADY_MEMBER',
  'an active member cannot join their group twice'
);

set local request.jwt.claim.sub to '99999999-9999-9999-9999-999999999999';
set local request.jwt.claims to '{"sub":"99999999-9999-9999-9999-999999999999","role":"authenticated"}';

select results_eq(
  $$ select status, group_id, retry_after_seconds from public.join_group('K7QM-4XRP', 'd0000000-0000-0000-0000-000000000009') $$,
  $$ values ('OK'::text, 'aaaaaaaa-0000-0000-0000-000000000001'::uuid, 0) $$,
  'a valid code joins its group'
);

reset role;

select is(
  (
    select mbr_role from member
    where mbr_group_id = 'aaaaaaaa-0000-0000-0000-000000000001'
      and mbr_user_id = '99999999-9999-9999-9999-999999999999'
      and mbr_left_at is null
  ),
  'MEMBER',
  'the new member is an active member, not an admin'
);

select is(
  (
    select count(*)::integer from private.join_attempt
    where jat_user_id = '99999999-9999-9999-9999-999999999999' and jat_succeeded
  ),
  1,
  'a successful join is logged'
);

set local role authenticated;
set local request.jwt.claim.sub to '88888888-8888-8888-8888-888888888888';
set local request.jwt.claims to '{"sub":"88888888-8888-8888-8888-888888888888","role":"authenticated"}';

select is(
  (select status from public.join_group('K7QM-4XRP', 'd0000000-0000-0000-0000-000000000008')),
  'OK',
  'a former member can join again'
);

reset role;

select results_eq(
  $$
    select count(*)::integer, (count(*) filter (where mbr_left_at is null))::integer from member
    where mbr_group_id = 'aaaaaaaa-0000-0000-0000-000000000001'
      and mbr_user_id = '88888888-8888-8888-8888-888888888888'
  $$,
  $$ values (2, 1) $$,
  'coming back adds a stay and keeps the previous one'
);

set local role authenticated;
set local request.jwt.claim.sub to '99999999-9999-9999-9999-999999999999';
set local request.jwt.claims to '{"sub":"99999999-9999-9999-9999-999999999999","role":"authenticated"}';

select throws_ok(
  $$ select public.join_group('FVMM-2345', 'd0000000-0000-0000-0000-000000000009') $$,
  'P0001', 'GROUP_FULL',
  'a group has at most 50 active members'
);

-- ---------------------------------------------------------------------------
-- Regeneration of the code of group A
-- ---------------------------------------------------------------------------
set local request.jwt.claim.sub to '22222222-2222-2222-2222-222222222222';
set local request.jwt.claims to '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';

select throws_ok(
  $$ select public.regenerate_invitation_code('aaaaaaaa-0000-0000-0000-000000000001') $$,
  'P0001', 'NOT_ADMIN',
  'a member who is not admin cannot regenerate the code'
);

set local request.jwt.claim.sub to '44444444-4444-4444-4444-444444444444';
set local request.jwt.claims to '{"sub":"44444444-4444-4444-4444-444444444444","role":"authenticated"}';

select throws_ok(
  $$ select public.regenerate_invitation_code('aaaaaaaa-0000-0000-0000-000000000001') $$,
  'P0001', 'NOT_ADMIN',
  'the admin of another group cannot regenerate the code'
);

set local request.jwt.claim.sub to '11111111-1111-1111-1111-111111111111';
set local request.jwt.claims to '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select throws_ok(
  $$ select public.regenerate_invitation_code('aaaaaaaa-0000-0000-0000-000000000001', 0) $$,
  'P0001', 'INVALID_EXPIRY',
  'a code lasts at least one day'
);

select lives_ok(
  $$ select public.regenerate_invitation_code('aaaaaaaa-0000-0000-0000-000000000001', 30) $$,
  'the admin regenerates the code'
);

select is(
  (
    select count(*)::integer from invitation_code
    where icd_group_id = 'aaaaaaaa-0000-0000-0000-000000000001'
      and icd_revoked_at is null
      and icd_code <> 'K7QM4XRP'
  ),
  1,
  'the group has a single active code, a new one'
);

select is(
  (
    select icd_expires_at - icd_created_at from invitation_code
    where icd_group_id = 'aaaaaaaa-0000-0000-0000-000000000001' and icd_revoked_at is null
  ),
  interval '30 days',
  'the admin chooses how long the new code lasts'
);

select is(
  (
    select status from public.preview_group(
      (
        select icd_code from invitation_code
        where icd_group_id = 'aaaaaaaa-0000-0000-0000-000000000001' and icd_revoked_at is null
      ),
      'd0000000-0000-0000-0000-000000000001'
    )
  ),
  'OK',
  'the new code works'
);

set local request.jwt.claim.sub to '66666666-6666-6666-6666-666666666666';
set local request.jwt.claims to '{"sub":"66666666-6666-6666-6666-666666666666","role":"authenticated"}';

select is(
  (select status from public.preview_group('K7QM-4XRP', 'd0000000-0000-0000-0000-000000000006')),
  'INVALID_CODE',
  'the previous code stops working at once'
);

-- ---------------------------------------------------------------------------
-- Who may call what
-- ---------------------------------------------------------------------------
select throws_ok(
  $$ select private.generate_invitation_code() $$,
  '42501', null,
  'the app cannot call the private helpers'
);

set local role anon;

select throws_ok(
  $$ select * from public.preview_group('K7QM-4XRP', 'd0000000-0000-0000-0000-000000000006') $$,
  '42501', null,
  'an anonymous client cannot call the group functions'
);

select * from finish();
rollback;
