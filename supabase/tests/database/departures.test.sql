-- Leaving a group and being removed from it: what holds a person there, who replaces
-- the admin, what happens to the codes of an emptied group, and what a correction may
-- no longer change for someone who left.
begin;
create extension if not exists pgtap with schema extensions;

select plan(53);

-- A zone where it is between 6:00 and 18:00 whenever the tests run: midnight of
-- its today is always past there, and 23:30 never yet.
select set_config(
  'test.daytime_zone',
  case when extract(hour from now() at time zone 'UTC') between 6 and 17 then 'UTC' else 'Etc/GMT-12' end,
  true
);
select set_config('test.today', (now() at time zone current_setting('test.daytime_zone'))::date::text, true);
select set_config('test.month', date_trunc('month', current_setting('test.today')::timestamp)::date::text, true);
-- 40 days ago is too late to be validated once its month is closed, and is never in
-- the month of yesterday.
select set_config('test.old_day', (current_setting('test.today')::date - 40)::text, true);
select set_config('test.old_month', date_trunc('month', current_setting('test.old_day')::timestamp)::date::text, true);

-- Fixtures, written as the table owner. Group A: Alice (admin), Bob, Chloé, David, Erin
-- (who had a first stay), a deleted account, and Frank, who left. Group B: Henri alone.
-- Group C: Grace (admin), a deleted account, and Frank, who left.
insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'alice@exemple.fr'),
  ('22222222-2222-2222-2222-222222222222', 'bob@exemple.fr'),
  ('33333333-3333-3333-3333-333333333333', 'chloe@exemple.fr'),
  ('44444444-4444-4444-4444-444444444444', 'david@exemple.fr'),
  ('55555555-5555-5555-5555-555555555555', 'erin@exemple.fr'),
  ('66666666-6666-6666-6666-666666666666', 'frank@exemple.fr'),
  ('77777777-7777-7777-7777-777777777777', 'grace@exemple.fr'),
  ('88888888-8888-8888-8888-888888888888', 'henri@exemple.fr');

insert into carpool_group (cpg_id, cpg_name, cpg_time_zone, cpg_created_at) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'Groupe A', current_setting('test.daytime_zone'), now() - interval '3 months'),
  ('bbbbbbbb-0000-0000-0000-000000000001', 'Groupe B', current_setting('test.daytime_zone'), now() - interval '3 months'),
  ('cccccccc-0000-0000-0000-000000000001', 'Groupe C', current_setting('test.daytime_zone'), now() - interval '3 months');

insert into member (mbr_id, mbr_group_id, mbr_user_id, mbr_role, mbr_joined_at, mbr_left_at) values
  ('a0000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'ADMIN', now() - interval '80 days', null),
  ('a0000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'MEMBER', now() - interval '80 days', null),
  ('a0000000-0000-0000-0000-000000000003', 'aaaaaaaa-0000-0000-0000-000000000001', '33333333-3333-3333-3333-333333333333', 'MEMBER', now() - interval '80 days', null),
  ('a0000000-0000-0000-0000-000000000004', 'aaaaaaaa-0000-0000-0000-000000000001', '44444444-4444-4444-4444-444444444444', 'MEMBER', now() - interval '80 days', null),
  ('a0000000-0000-0000-0000-000000000005', 'aaaaaaaa-0000-0000-0000-000000000001', '55555555-5555-5555-5555-555555555555', 'MEMBER', now() - interval '50 days', null),
  ('a0000000-0000-0000-0000-000000000015', 'aaaaaaaa-0000-0000-0000-000000000001', '55555555-5555-5555-5555-555555555555', 'MEMBER', now() - interval '80 days', now() - interval '60 days'),
  ('a0000000-0000-0000-0000-000000000006', 'aaaaaaaa-0000-0000-0000-000000000001', '66666666-6666-6666-6666-666666666666', 'MEMBER', now() - interval '80 days', now() - interval '1 hour'),
  ('a0000000-0000-0000-0000-000000000009', 'aaaaaaaa-0000-0000-0000-000000000001', null, 'MEMBER', now() - interval '80 days', null),
  ('b0000000-0000-0000-0000-000000000008', 'bbbbbbbb-0000-0000-0000-000000000001', '88888888-8888-8888-8888-888888888888', 'ADMIN', now() - interval '80 days', null),
  ('c0000000-0000-0000-0000-000000000007', 'cccccccc-0000-0000-0000-000000000001', '77777777-7777-7777-7777-777777777777', 'ADMIN', now() - interval '80 days', null),
  ('c0000000-0000-0000-0000-000000000006', 'cccccccc-0000-0000-0000-000000000001', '66666666-6666-6666-6666-666666666666', 'MEMBER', now() - interval '80 days', now() - interval '10 days'),
  ('c0000000-0000-0000-0000-000000000009', 'cccccccc-0000-0000-0000-000000000001', null, 'MEMBER', now() - interval '80 days', null);

insert into invitation_code (icd_group_id, icd_code, icd_created_by, icd_expires_at) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'AAAA2222', 'a0000000-0000-0000-0000-000000000001', now() + interval '7 days'),
  ('cccccccc-0000-0000-0000-000000000001', 'CCCC2222', 'c0000000-0000-0000-0000-000000000007', now() + interval '7 days');

-- Trip 1, in two days: Bob drives Chloé. Trip 2, since midnight today: Bob drives nobody.
-- Trip 3, since midnight today: David drives Erin. Trip 4, yesterday, validated: David
-- drove, Frank was absent. Trip 5, 40 days ago, forgotten: Chloé drove Bob.
insert into trip (trp_id, trp_group_id, trp_driver_id, trp_date, trp_price_cents, trp_seats, trp_departure_time, trp_return_time, trp_validated_at) values
  ('f0000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', current_setting('test.today')::date + 2, 800, 3, '08:00', '18:00', null),
  ('f0000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', current_setting('test.today')::date, 800, 3, '00:00', '23:30', null),
  ('f0000000-0000-0000-0000-000000000003', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000004', current_setting('test.today')::date, 800, 3, '00:00', '23:30', null),
  ('f0000000-0000-0000-0000-000000000004', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000004', current_setting('test.today')::date - 1, 800, 3, '08:00', '18:00', now()),
  ('f0000000-0000-0000-0000-000000000005', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000003', current_setting('test.old_day')::date, 800, 3, '08:00', '18:00', null);

insert into trip_member (tmb_trip_id, tmb_group_id, tmb_member_id, tmb_joined_at, tmb_is_absent) values
  ('f0000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000003', now() - interval '1 hour', false),
  ('f0000000-0000-0000-0000-000000000003', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000005', now() - interval '2 days', false),
  ('f0000000-0000-0000-0000-000000000004', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000006', now() - interval '3 days', true),
  ('f0000000-0000-0000-0000-000000000005', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', now() - interval '41 days', false);

-- ---------------------------------------------------------------------------
-- Who may call
-- ---------------------------------------------------------------------------

select ok(
  not has_function_privilege('anon', 'public.leave_group(uuid, uuid)', 'execute'),
  'anon cannot leave a group'
);
select ok(
  not has_function_privilege('anon', 'public.remove_member(uuid)', 'execute'),
  'anon cannot remove a member'
);
select ok(
  not has_function_privilege('authenticated', 'private.check_departure(public.member)', 'execute'),
  'the check of a departure is not exposed'
);

set local role authenticated;
set local request.jwt.claim.sub to '';
set local request.jwt.claims to '';

select throws_ok(
  $$ select public.leave_group('aaaaaaaa-0000-0000-0000-000000000001', null) $$,
  'P0001', 'NOT_AUTHENTICATED',
  'leaving needs a session'
);
select throws_ok(
  $$ select public.remove_member('a0000000-0000-0000-0000-000000000003') $$,
  'P0001', 'NOT_AUTHENTICATED',
  'removing needs a session'
);

set local request.jwt.claim.sub to '88888888-8888-8888-8888-888888888888';
set local request.jwt.claims to '{"sub":"88888888-8888-8888-8888-888888888888","role":"authenticated"}';

select throws_ok(
  $$ select public.leave_group('aaaaaaaa-0000-0000-0000-000000000001', null) $$,
  'P0001', 'NOT_MEMBER',
  'nobody leaves a group they are not in'
);
select throws_ok(
  $$ select public.remove_member('a0000000-0000-0000-0000-000000000003') $$,
  'P0001', 'MEMBER_NOT_FOUND',
  'an admin does not reach the members of another group'
);

set local request.jwt.claim.sub to '66666666-6666-6666-6666-666666666666';
set local request.jwt.claims to '{"sub":"66666666-6666-6666-6666-666666666666","role":"authenticated"}';

select throws_ok(
  $$ select public.leave_group('aaaaaaaa-0000-0000-0000-000000000001', null) $$,
  'P0001', 'NOT_MEMBER',
  'nobody leaves twice'
);

-- ---------------------------------------------------------------------------
-- A trip to come
-- ---------------------------------------------------------------------------

set local request.jwt.claim.sub to '33333333-3333-3333-3333-333333333333';
set local request.jwt.claims to '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';

select throws_ok(
  $$ select public.leave_group('aaaaaaaa-0000-0000-0000-000000000001', null) $$,
  'P0001', 'TRIP_UPCOMING',
  'a passenger of a trip to come stays'
);

set local request.jwt.claim.sub to '11111111-1111-1111-1111-111111111111';
set local request.jwt.claims to '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select throws_ok(
  $$ select public.remove_member('a0000000-0000-0000-0000-000000000003') $$,
  'P0001', 'TRIP_UPCOMING',
  'the admin removes a member under the same conditions'
);

reset role;
delete from trip_member where tmb_trip_id = 'f0000000-0000-0000-0000-000000000001';
set local role authenticated;

set local request.jwt.claim.sub to '22222222-2222-2222-2222-222222222222';
set local request.jwt.claims to '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';

select throws_ok(
  $$ select public.leave_group('aaaaaaaa-0000-0000-0000-000000000001', null) $$,
  'P0001', 'TRIP_UPCOMING',
  'a driver with nobody aboard yet stays too'
);

reset role;
update trip set trp_cancelled_at = now() where trp_id = 'f0000000-0000-0000-0000-000000000001';
set local role authenticated;

-- ---------------------------------------------------------------------------
-- A past trip to validate
-- ---------------------------------------------------------------------------

select throws_ok(
  $$ select public.leave_group('aaaaaaaa-0000-0000-0000-000000000001', null) $$,
  'P0001', 'TRIP_TO_VALIDATE',
  'a forgotten trip holds its passenger as long as its month is open'
);

set local request.jwt.claim.sub to '33333333-3333-3333-3333-333333333333';
set local request.jwt.claims to '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';

select throws_ok(
  $$ select public.leave_group('aaaaaaaa-0000-0000-0000-000000000001', null) $$,
  'P0001', 'TRIP_TO_VALIDATE',
  'a forgotten trip holds its driver as long as its month is open'
);

set local request.jwt.claim.sub to '55555555-5555-5555-5555-555555555555';
set local request.jwt.claims to '{"sub":"55555555-5555-5555-5555-555555555555","role":"authenticated"}';

select throws_ok(
  $$ select public.leave_group('aaaaaaaa-0000-0000-0000-000000000001', null) $$,
  'P0001', 'TRIP_TO_VALIDATE',
  'the trip of the day holds its passenger once it has left'
);

set local request.jwt.claim.sub to '44444444-4444-4444-4444-444444444444';
set local request.jwt.claims to '{"sub":"44444444-4444-4444-4444-444444444444","role":"authenticated"}';

select throws_ok(
  $$ select public.leave_group('aaaaaaaa-0000-0000-0000-000000000001', null) $$,
  'P0001', 'TRIP_TO_VALIDATE',
  'the trip of the day holds its driver once it has left'
);

-- ---------------------------------------------------------------------------
-- A balance, over every stay of the person
-- ---------------------------------------------------------------------------

select lives_ok(
  $$ select public.validate_trip('f0000000-0000-0000-0000-000000000003', 800, null, '{a0000000-0000-0000-0000-000000000005}', '{}', '{}') $$,
  'David validates the trip of the day'
);
select throws_ok(
  $$ select public.leave_group('aaaaaaaa-0000-0000-0000-000000000001', null) $$,
  'P0001', 'BALANCE_NOT_SETTLED',
  'a member who is owed money this month stays'
);

set local request.jwt.claim.sub to '55555555-5555-5555-5555-555555555555';
set local request.jwt.claims to '{"sub":"55555555-5555-5555-5555-555555555555","role":"authenticated"}';

select throws_ok(
  $$ select public.leave_group('aaaaaaaa-0000-0000-0000-000000000001', null) $$,
  'P0001', 'BALANCE_NOT_SETTLED',
  'a member who owes money this month stays'
);

-- David owes the same amount to the first stay of Erin: over both stays, she is even.
-- She still owes Bob, for that first stay, a transfer of a closed month.
reset role;
insert into ledger_entry (lge_group_id, lge_debtor_id, lge_creditor_id, lge_amount_cents, lge_kind, lge_origin_id, lge_month) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000004', 'a0000000-0000-0000-0000-000000000015', 400, 'TRIP_SHARE', gen_random_uuid(), current_setting('test.month')::date);
insert into month_closing (mcl_group_id, mcl_month) values
  ('aaaaaaaa-0000-0000-0000-000000000001', current_setting('test.old_month')::date);
insert into transfer (trf_id, trf_group_id, trf_month, trf_debtor_id, trf_creditor_id, trf_amount_cents) values
  ('e0000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', current_setting('test.old_month')::date, 'a0000000-0000-0000-0000-000000000015', 'a0000000-0000-0000-0000-000000000002', 250);
set local role authenticated;

-- ---------------------------------------------------------------------------
-- A transfer
-- ---------------------------------------------------------------------------

select throws_ok(
  $$ select public.leave_group('aaaaaaaa-0000-0000-0000-000000000001', null) $$,
  'P0001', 'TRANSFER_PENDING',
  'a transfer to pay holds its debtor, whatever the stay it comes from'
);

set local request.jwt.claim.sub to '22222222-2222-2222-2222-222222222222';
set local request.jwt.claims to '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';

select throws_ok(
  $$ select public.leave_group('aaaaaaaa-0000-0000-0000-000000000001', null) $$,
  'P0001', 'TRANSFER_PENDING',
  'a transfer to receive holds its creditor, whom neither a trip nobody took nor a trip out of reach holds'
);

reset role;
update transfer set trf_declared_at = now() where trf_id = 'e0000000-0000-0000-0000-000000000001';
set local role authenticated;
set local request.jwt.claim.sub to '55555555-5555-5555-5555-555555555555';
set local request.jwt.claims to '{"sub":"55555555-5555-5555-5555-555555555555","role":"authenticated"}';

select throws_ok(
  $$ select public.leave_group('aaaaaaaa-0000-0000-0000-000000000001', null) $$,
  'P0001', 'TRANSFER_PENDING',
  'a declared transfer still holds its debtor'
);

reset role;
update transfer set trf_confirmed_at = now() where trf_id = 'e0000000-0000-0000-0000-000000000001';
set local role authenticated;

-- ---------------------------------------------------------------------------
-- Leaving
-- ---------------------------------------------------------------------------

select throws_ok(
  $$ select public.leave_group('aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000003') $$,
  'P0001', 'NOT_ADMIN',
  'only the admin names a replacement'
);
select lives_ok(
  $$ select public.leave_group('aaaaaaaa-0000-0000-0000-000000000001', null) $$,
  'Erin leaves once everything is settled'
);
select is_empty(
  $$ select * from public.list_my_groups() $$,
  'the group is gone from the ones of Erin'
);

reset role;
select results_eq(
  $$ select mbr_left_at is not null, mbr_role from member where mbr_id = 'a0000000-0000-0000-0000-000000000005' $$,
  $$ values (true, 'MEMBER'::text) $$,
  'her stay is ended, not deleted'
);
select results_eq(
  $$ select icd_revoked_at is null from invitation_code where icd_code = 'AAAA2222' $$,
  $$ values (true) $$,
  'the code of a group that still has members works'
);
set local role authenticated;

-- ---------------------------------------------------------------------------
-- Correcting a trip of someone who left
-- ---------------------------------------------------------------------------

set local request.jwt.claim.sub to '44444444-4444-4444-4444-444444444444';
set local request.jwt.claims to '{"sub":"44444444-4444-4444-4444-444444444444","role":"authenticated"}';

select throws_ok(
  $$
    select public.validate_trip(
      'f0000000-0000-0000-0000-000000000003', 800,
      (select t.trp_validated_at from public.trip t where t.trp_id = 'f0000000-0000-0000-0000-000000000003'),
      '{}', '{a0000000-0000-0000-0000-000000000005}', '{}'
    )
  $$,
  'P0001', 'PASSENGER_LEFT',
  'someone who left and rode is not made absent'
);
select throws_ok(
  $$
    select public.validate_trip(
      'f0000000-0000-0000-0000-000000000003', 800,
      (select t.trp_validated_at from public.trip t where t.trp_id = 'f0000000-0000-0000-0000-000000000003'),
      '{a0000000-0000-0000-0000-000000000005}', '{}', '{a0000000-0000-0000-0000-000000000003}'
    )
  $$,
  'P0001', 'PASSENGER_LEFT',
  'nobody is added next to someone who left: their share would change'
);
select lives_ok(
  $$
    select public.validate_trip(
      'f0000000-0000-0000-0000-000000000003', 800,
      (select t.trp_validated_at from public.trip t where t.trp_id = 'f0000000-0000-0000-0000-000000000003'),
      '{a0000000-0000-0000-0000-000000000005}', '{}', '{}'
    )
  $$,
  'a correction that changes nothing for them is accepted'
);
select throws_ok(
  $$
    select public.validate_trip(
      'f0000000-0000-0000-0000-000000000004', 800,
      (select t.trp_validated_at from public.trip t where t.trp_id = 'f0000000-0000-0000-0000-000000000004'),
      '{a0000000-0000-0000-0000-000000000006}', '{}', '{}'
    )
  $$,
  'P0001', 'PASSENGER_LEFT',
  'someone absent who left is not put back aboard'
);

-- ---------------------------------------------------------------------------
-- Removing a member
-- ---------------------------------------------------------------------------

select throws_ok(
  $$ select public.remove_member('a0000000-0000-0000-0000-000000000003') $$,
  'P0001', 'NOT_ADMIN',
  'a member removes nobody'
);

set local request.jwt.claim.sub to '11111111-1111-1111-1111-111111111111';
set local request.jwt.claims to '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select throws_ok(
  $$ select public.remove_member('a0000000-0000-0000-0000-000000000001') $$,
  'P0001', 'CANNOT_REMOVE_SELF',
  'the admin does not remove themselves'
);
select throws_ok(
  $$ select public.remove_member('a0000000-0000-0000-0000-000000000005') $$,
  'P0001', 'MEMBER_NOT_FOUND',
  'someone who left is not removed'
);
select throws_ok(
  $$ select public.remove_member('b0000000-0000-0000-0000-000000000008') $$,
  'P0001', 'MEMBER_NOT_FOUND',
  'a member of another group is reported as missing'
);
select throws_ok(
  $$ select public.remove_member('a0000000-0000-0000-0000-0000000000ff') $$,
  'P0001', 'MEMBER_NOT_FOUND',
  'an unknown member is missing'
);

-- The names of the replacements are checked while the deleted account is still there.
select throws_ok(
  $$ select public.leave_group('aaaaaaaa-0000-0000-0000-000000000001', null) $$,
  'P0001', 'SUCCESSOR_REQUIRED',
  'the admin names a replacement before leaving'
);
select throws_ok(
  $$ select public.leave_group('aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000009') $$,
  'P0001', 'SUCCESSOR_NOT_FOUND',
  'a deleted account replaces nobody'
);
select throws_ok(
  $$ select public.leave_group('aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000005') $$,
  'P0001', 'SUCCESSOR_NOT_FOUND',
  'someone who left replaces nobody'
);
select throws_ok(
  $$ select public.leave_group('aaaaaaaa-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000008') $$,
  'P0001', 'SUCCESSOR_NOT_FOUND',
  'a member of another group replaces nobody'
);
select throws_ok(
  $$ select public.leave_group('aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001') $$,
  'P0001', 'SUCCESSOR_NOT_FOUND',
  'the admin does not replace themselves'
);

select lives_ok(
  $$ select public.remove_member('a0000000-0000-0000-0000-000000000003') $$,
  'the admin removes Chloé, whom a trip out of reach no longer holds'
);
select lives_ok(
  $$ select public.remove_member('a0000000-0000-0000-0000-000000000009') $$,
  'the admin removes a deleted account'
);

reset role;
select results_eq(
  $$ select mbr_id from member where mbr_group_id = 'aaaaaaaa-0000-0000-0000-000000000001' and mbr_left_at is null order by mbr_id $$,
  $$ values
    ('a0000000-0000-0000-0000-000000000001'::uuid),
    ('a0000000-0000-0000-0000-000000000002'::uuid),
    ('a0000000-0000-0000-0000-000000000004'::uuid) $$,
  'both are out, and nobody else'
);
set local role authenticated;

-- ---------------------------------------------------------------------------
-- The admin leaves
-- ---------------------------------------------------------------------------

select lives_ok(
  $$ select public.leave_group('aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002') $$,
  'Alice leaves and names Bob'
);

reset role;
select results_eq(
  $$ select mbr_id, mbr_role, mbr_left_at is null from member
      where mbr_id in ('a0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002')
      order by mbr_id $$,
  $$ values
    ('a0000000-0000-0000-0000-000000000001'::uuid, 'ADMIN'::text, false),
    ('a0000000-0000-0000-0000-000000000002'::uuid, 'ADMIN'::text, true) $$,
  'Bob runs the group'
);
set local role authenticated;

set local request.jwt.claim.sub to '22222222-2222-2222-2222-222222222222';
set local request.jwt.claims to '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';

select throws_ok(
  $$ select public.remove_member('a0000000-0000-0000-0000-000000000001') $$,
  'P0001', 'MEMBER_NOT_FOUND',
  'the former admin is not a member any more'
);

-- ---------------------------------------------------------------------------
-- The last member leaves
-- ---------------------------------------------------------------------------

set local request.jwt.claim.sub to '77777777-7777-7777-7777-777777777777';
set local request.jwt.claims to '{"sub":"77777777-7777-7777-7777-777777777777","role":"authenticated"}';

select lives_ok(
  $$ select public.leave_group('cccccccc-0000-0000-0000-000000000001', null) $$,
  'the last member with an account leaves without a replacement'
);
select is_empty(
  $$ select * from public.list_my_groups() $$,
  'the group is gone from the app'
);

reset role;
select results_eq(
  $$ select icd_revoked_at is not null from invitation_code where icd_code = 'CCCC2222' $$,
  $$ values (true) $$,
  'nobody joins an empty group with its code'
);
select results_eq(
  $$ select count(*)::integer from carpool_group where cpg_id = 'cccccccc-0000-0000-0000-000000000001' $$,
  $$ values (1) $$,
  'the history of the group is kept'
);

-- ---------------------------------------------------------------------------
-- Coming back
-- ---------------------------------------------------------------------------

select lives_ok(
  $$ insert into member (mbr_id, mbr_group_id, mbr_user_id) values
    ('a0000000-0000-0000-0000-000000000025', 'aaaaaaaa-0000-0000-0000-000000000001', '55555555-5555-5555-5555-555555555555') $$,
  'Erin comes back, as a new member'
);
set local role authenticated;
set local request.jwt.claim.sub to '44444444-4444-4444-4444-444444444444';
set local request.jwt.claims to '{"sub":"44444444-4444-4444-4444-444444444444","role":"authenticated"}';

select lives_ok(
  $$
    select public.validate_trip(
      'f0000000-0000-0000-0000-000000000003', 800,
      (select t.trp_validated_at from public.trip t where t.trp_id = 'f0000000-0000-0000-0000-000000000003'),
      '{}', '{a0000000-0000-0000-0000-000000000005}', '{}'
    )
  $$,
  'her former trip can be corrected again: she is there to settle it'
);
select lives_ok(
  $$
    select public.validate_trip(
      'f0000000-0000-0000-0000-000000000004', 800,
      (select t.trp_validated_at from public.trip t where t.trp_id = 'f0000000-0000-0000-0000-000000000004'),
      '{}', '{a0000000-0000-0000-0000-000000000006}', '{a0000000-0000-0000-0000-000000000002}'
    )
  $$,
  'someone who left and was absent does not hold back the others'
);

reset role;
select * from finish();
rollback;
