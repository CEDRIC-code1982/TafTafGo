-- The typical week and the plans of a day: each person writes and reads their own
-- only, a day set on its own wins over the typical week, a trip wins over both, and
-- colleagues get no more than who comes today and who still has no seat.
begin;
create extension if not exists pgtap with schema extensions;

select plan(37);

-- The groups below keep the default time zone, Europe/Paris. Next Monday is 1 to 7
-- days ahead, whatever the day the tests run; last Friday is always past.
select set_config('test.today', (now() at time zone 'Europe/Paris')::date::text, true);
select set_config('test.monday', (date_trunc('week', current_setting('test.today')::date)::date + 7)::text, true);
select set_config('test.last_friday', (date_trunc('week', current_setting('test.today')::date)::date - 3)::text, true);

-- Fixtures, written as the table owner: group A (Alice, Bob, Dan, Erin, Frank and
-- Ivan; Chloé left it), group B (Alice, Bob and Hugo), group C (Grace and Hugo).
insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'alice@exemple.fr'),
  ('22222222-2222-2222-2222-222222222222', 'bob@exemple.fr'),
  ('33333333-3333-3333-3333-333333333333', 'chloe@exemple.fr'),
  ('44444444-4444-4444-4444-444444444444', 'dan@exemple.fr'),
  ('55555555-5555-5555-5555-555555555555', 'erin@exemple.fr'),
  ('66666666-6666-6666-6666-666666666666', 'frank@exemple.fr'),
  ('77777777-7777-7777-7777-777777777777', 'grace@exemple.fr'),
  ('88888888-8888-8888-8888-888888888888', 'hugo@exemple.fr'),
  ('99999999-9999-9999-9999-999999999999', 'ivan@exemple.fr');

insert into profile (prf_user_id, prf_first_name) values
  ('11111111-1111-1111-1111-111111111111', 'Alice'),
  ('22222222-2222-2222-2222-222222222222', 'Bob'),
  ('33333333-3333-3333-3333-333333333333', 'Chloé'),
  ('44444444-4444-4444-4444-444444444444', 'Dan'),
  ('55555555-5555-5555-5555-555555555555', 'Erin'),
  ('66666666-6666-6666-6666-666666666666', 'Frank'),
  ('77777777-7777-7777-7777-777777777777', 'Grace'),
  ('88888888-8888-8888-8888-888888888888', 'Hugo'),
  ('99999999-9999-9999-9999-999999999999', 'Ivan');

insert into carpool_group (cpg_id, cpg_name) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'Groupe A'),
  ('bbbbbbbb-0000-0000-0000-000000000001', 'Groupe B'),
  ('cccccccc-0000-0000-0000-000000000001', 'Groupe C');

insert into member (mbr_id, mbr_group_id, mbr_user_id, mbr_role, mbr_joined_at, mbr_left_at) values
  ('a0000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'ADMIN', '2026-09-01', null),
  ('a0000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'MEMBER', '2026-09-01', null),
  ('a0000000-0000-0000-0000-000000000003', 'aaaaaaaa-0000-0000-0000-000000000001', '33333333-3333-3333-3333-333333333333', 'MEMBER', '2026-09-01', '2026-11-30'),
  ('a0000000-0000-0000-0000-000000000004', 'aaaaaaaa-0000-0000-0000-000000000001', '44444444-4444-4444-4444-444444444444', 'MEMBER', '2026-09-01', null),
  ('a0000000-0000-0000-0000-000000000005', 'aaaaaaaa-0000-0000-0000-000000000001', '55555555-5555-5555-5555-555555555555', 'MEMBER', '2026-09-01', null),
  ('a0000000-0000-0000-0000-000000000006', 'aaaaaaaa-0000-0000-0000-000000000001', '66666666-6666-6666-6666-666666666666', 'MEMBER', '2026-09-01', null),
  ('a0000000-0000-0000-0000-000000000009', 'aaaaaaaa-0000-0000-0000-000000000001', '99999999-9999-9999-9999-999999999999', 'MEMBER', '2026-09-01', null),
  ('b0000000-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'ADMIN', '2026-10-01', null),
  ('b0000000-0000-0000-0000-000000000002', 'bbbbbbbb-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'MEMBER', '2026-10-01', null),
  ('b0000000-0000-0000-0000-000000000008', 'bbbbbbbb-0000-0000-0000-000000000001', '88888888-8888-8888-8888-888888888888', 'MEMBER', '2026-10-01', null),
  ('c0000000-0000-0000-0000-000000000007', 'cccccccc-0000-0000-0000-000000000001', '77777777-7777-7777-7777-777777777777', 'ADMIN', '2026-09-01', null),
  ('c0000000-0000-0000-0000-000000000008', 'cccccccc-0000-0000-0000-000000000001', '88888888-8888-8888-8888-888888888888', 'MEMBER', '2026-09-01', null);

-- Next Monday: Dan drives Alice, and Frank who is marked absent; Grace drives Hugo.
-- Today: Grace drives nobody.
insert into trip (trp_id, trp_group_id, trp_driver_id, trp_date, trp_price_cents, trp_seats, trp_departure_time, trp_return_time) values
  ('e1000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000004', current_setting('test.monday')::date, 800, 3, '08:00', '18:00'),
  ('e3000000-0000-0000-0000-000000000001', 'cccccccc-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000007', current_setting('test.monday')::date, 600, 3, '08:00', '18:00'),
  ('e3000000-0000-0000-0000-000000000002', 'cccccccc-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000007', current_setting('test.today')::date, 600, 3, '08:00', '18:00');

insert into trip_member (tmb_trip_id, tmb_group_id, tmb_member_id, tmb_is_absent) values
  ('e1000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', false),
  ('e1000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000006', true),
  ('e3000000-0000-0000-0000-000000000001', 'cccccccc-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000008', false);

-- Mondays: Bob, Chloé, Frank, Grace and Ivan ride, Dan works from home.
insert into typical_day (tpd_user_id, tpd_weekday, tpd_status) values
  ('22222222-2222-2222-2222-222222222222', 1, 'PASSENGER'),
  ('33333333-3333-3333-3333-333333333333', 1, 'PASSENGER'),
  ('44444444-4444-4444-4444-444444444444', 1, 'REMOTE'),
  ('66666666-6666-6666-6666-666666666666', 1, 'PASSENGER'),
  ('77777777-7777-7777-7777-777777777777', 1, 'PASSENGER'),
  ('99999999-9999-9999-9999-999999999999', 1, 'PASSENGER');

-- Next Monday, Erin means to drive and Ivan stays at home. Alice and Bob each have
-- a plan left from last Friday.
insert into day_plan (dpl_user_id, dpl_date, dpl_status) values
  ('55555555-5555-5555-5555-555555555555', current_setting('test.monday')::date, 'DRIVER'),
  ('99999999-9999-9999-9999-999999999999', current_setting('test.monday')::date, 'REMOTE'),
  ('11111111-1111-1111-1111-111111111111', current_setting('test.last_friday')::date, 'REMOTE'),
  ('22222222-2222-2222-2222-222222222222', current_setting('test.last_friday')::date, 'REMOTE');

-- ---------------------------------------------------------------------------
-- Alice: her typical week
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claim.sub to '11111111-1111-1111-1111-111111111111';
set local request.jwt.claims to '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select is_empty(
  $$ select * from public.list_my_typical_days() $$,
  'a person without a typical week reads no day'
);

select lives_ok(
  $$ select public.save_typical_week(array['PASSENGER', 'REMOTE', null, 'DRIVER', 'PASSENGER']) $$,
  'a person saves their typical week, a day left without a choice'
);

select results_eq(
  $$ select weekday, status from public.list_my_typical_days() $$,
  $$ values (1, 'PASSENGER'), (2, 'REMOTE'), (4, 'DRIVER'), (5, 'PASSENGER') $$,
  'they read the days with a choice, Monday first'
);

select results_eq(
  $$
    select plan_date - current_setting('test.monday')::date, status, is_exception
    from public.list_my_day_plans(current_setting('test.monday')::date, current_setting('test.monday')::date + 6)
  $$,
  $$
    values
      (0, 'PASSENGER', false),
      (1, 'REMOTE', false),
      (2, null, false),
      (3, 'DRIVER', false),
      (4, 'PASSENGER', false)
  $$,
  'the typical week applies to the days of a week, without its weekend'
);

select throws_ok(
  $$ select public.save_typical_week(array['REMOTE', 'REMOTE', 'REMOTE', 'REMOTE']) $$,
  'P0001', 'INVALID_TYPICAL_WEEK',
  'a typical week has five days'
);

select throws_ok(
  $$ select public.save_typical_week(null) $$,
  'P0001', 'INVALID_TYPICAL_WEEK',
  'a missing typical week is refused'
);

select throws_ok(
  $$ select public.save_typical_week(array['REMOTE', 'HOLIDAY', null, null, null]) $$,
  'P0001', 'INVALID_DAY_STATUS',
  'a typical week only takes the three choices'
);

-- ---------------------------------------------------------------------------
-- Alice: the plan of one day
-- ---------------------------------------------------------------------------

select lives_ok(
  $$ select public.set_day_plan(current_setting('test.monday')::date + 1, 'DRIVER') $$,
  'a person plans one day on its own'
);

select results_eq(
  $$
    select status, is_exception
    from public.list_my_day_plans(current_setting('test.monday')::date + 1, current_setting('test.monday')::date + 1)
  $$,
  $$ values ('DRIVER', true) $$,
  'the plan of the day wins over the typical week'
);

select is_empty(
  $$ select * from day_plan where dpl_date < current_setting('test.today')::date $$,
  'planning a day removes the past days of the person'
);

select lives_ok(
  $$ select public.set_day_plan(current_setting('test.monday')::date + 1, 'PASSENGER') $$,
  'a person changes the plan of the same day'
);

select lives_ok(
  $$ select public.save_typical_week(array['REMOTE', 'REMOTE', 'REMOTE', null, null]) $$,
  'a person replaces their typical week'
);

select results_eq(
  $$
    select plan_date - current_setting('test.monday')::date, status, is_exception
    from public.list_my_day_plans(current_setting('test.monday')::date, current_setting('test.monday')::date + 6)
  $$,
  $$
    values
      (0, 'REMOTE', false),
      (1, 'PASSENGER', true),
      (2, 'REMOTE', false),
      (3, null, false),
      (4, null, false)
  $$,
  'the new typical week shows at once, except on the day planned on its own'
);

select throws_ok(
  $$ select public.set_day_plan(current_setting('test.monday')::date + 1, 'HOLIDAY') $$,
  'P0001', 'INVALID_DAY_STATUS',
  'a day only takes the three choices'
);

select throws_ok(
  $$ select public.set_day_plan(current_setting('test.monday')::date + 1, null) $$,
  'P0001', 'INVALID_DAY_STATUS',
  'a day is not planned without a choice'
);

select throws_ok(
  $$ select public.set_day_plan(current_setting('test.monday')::date + 5, 'REMOTE') $$,
  'P0001', 'INVALID_DAY',
  'a Saturday is not planned'
);

select throws_ok(
  $$ select public.set_day_plan(current_setting('test.monday')::date + 14, 'REMOTE') $$,
  'P0001', 'INVALID_DAY',
  'a day further than 14 days is not planned'
);

select throws_ok(
  $$ select public.set_day_plan(current_setting('test.last_friday')::date, 'REMOTE') $$,
  'P0001', 'DAY_PAST',
  'a past day is not planned'
);

select throws_ok(
  $$ select public.set_day_plan(current_setting('test.monday')::date, 'REMOTE') $$,
  'P0001', 'ALREADY_RIDING',
  'the plan of a day does not change while the person rides that day'
);

select throws_ok(
  $$ select * from public.list_my_day_plans(current_setting('test.monday')::date, current_setting('test.monday')::date + 31) $$,
  'P0001', 'INVALID_PERIOD',
  'a period is 31 days at most'
);

-- ---------------------------------------------------------------------------
-- Alice: nothing of the plans of others
-- ---------------------------------------------------------------------------

select results_eq(
  $$ select distinct tpd_user_id from typical_day $$,
  $$ values ('11111111-1111-1111-1111-111111111111'::uuid) $$,
  'a member does not read the typical week of a colleague'
);

select results_eq(
  $$ select distinct dpl_user_id from day_plan $$,
  $$ values ('11111111-1111-1111-1111-111111111111'::uuid) $$,
  'a member does not read the planned days of a colleague'
);

select throws_ok(
  $$ insert into typical_day values ('11111111-1111-1111-1111-111111111111', 4, 'REMOTE') $$,
  '42501', null,
  'the typical week is not written directly'
);

select throws_ok(
  $$ delete from day_plan $$,
  '42501', null,
  'the planned days are not written directly'
);

select throws_ok(
  $$ select * from private.presence_on('11111111-1111-1111-1111-111111111111', current_setting('test.monday')::date) $$,
  '42501', null,
  'a member does not read who comes on another day'
);

-- ---------------------------------------------------------------------------
-- Dan drives next Monday; Grace belongs to another group
-- ---------------------------------------------------------------------------
set local request.jwt.claim.sub to '44444444-4444-4444-4444-444444444444';
set local request.jwt.claims to '{"sub":"44444444-4444-4444-4444-444444444444","role":"authenticated"}';

select throws_ok(
  $$ select public.set_day_plan(current_setting('test.monday')::date, 'REMOTE') $$,
  'P0001', 'ALREADY_DRIVING',
  'the plan of a day does not change while the person drives that day'
);

set local request.jwt.claim.sub to '77777777-7777-7777-7777-777777777777';
set local request.jwt.claims to '{"sub":"77777777-7777-7777-7777-777777777777","role":"authenticated"}';

select results_eq(
  $$ select tpd_user_id from typical_day $$,
  $$ values ('77777777-7777-7777-7777-777777777777'::uuid) $$,
  'a user of another group reads their own typical week only'
);

select is_empty(
  $$ select * from day_plan $$,
  'a user of another group reads none of the planned days'
);

-- ---------------------------------------------------------------------------
-- Who comes today: Hugo, in group C with Grace who drives; Chloé, without a group
-- ---------------------------------------------------------------------------
set local request.jwt.claim.sub to '88888888-8888-8888-8888-888888888888';
set local request.jwt.claims to '{"sub":"88888888-8888-8888-8888-888888888888","role":"authenticated"}';

select ok(
  (select colleague_count >= 1 from public.get_today_presence()),
  'a member reads how many colleagues come today'
);

set local request.jwt.claim.sub to '33333333-3333-3333-3333-333333333333';
set local request.jwt.claims to '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';

select results_eq(
  $$ select colleague_count, unseated from public.get_today_presence() $$,
  $$ values (0, '[]'::jsonb) $$,
  'a former member reads nothing of the group they left'
);

-- ---------------------------------------------------------------------------
-- An anonymous client
-- ---------------------------------------------------------------------------
set local role anon;

select throws_ok(
  $$ select public.save_typical_week(array['REMOTE', null, null, null, null]) $$,
  '42501', null,
  'an anonymous client saves no typical week'
);

select throws_ok(
  $$ select * from public.get_today_presence() $$,
  '42501', null,
  'an anonymous client does not read who comes'
);

-- ---------------------------------------------------------------------------
-- Who comes next Monday, read as the table owner: a typical week has no weekend,
-- so that the presence of today cannot be tested every day of the week
-- ---------------------------------------------------------------------------
reset role;

-- Bob (planned, in both groups), Dan (drives, though planned at home), Erin (means
-- to drive) and Hugo (rides in a car of group C). Neither Frank, marked absent, nor
-- Ivan, at home that day, nor Chloé, who left, nor Grace, of another group.
select results_eq(
  $$
    select p.colleague_count, p.unseated
    from private.presence_on('11111111-1111-1111-1111-111111111111', current_setting('test.monday')::date) p
  $$,
  $$ values (4, '[{"member_id": "a0000000-0000-0000-0000-000000000002", "first_name": "Bob"}]'::jsonb) $$,
  'colleagues come by trip or by plan, each counted once, and a planned passenger without a trip has no seat'
);

update trip set trp_cancelled_at = now() where trp_id = 'e1000000-0000-0000-0000-000000000001';

select results_eq(
  $$
    select p.colleague_count, u.person ->> 'first_name'
    from private.presence_on('11111111-1111-1111-1111-111111111111', current_setting('test.monday')::date) p
    cross join lateral jsonb_array_elements(p.unseated) with ordinality as u (person, position)
    order by u.position
  $$,
  $$ values (4, 'Bob'), (4, 'Frank') $$,
  'once the trip is cancelled, its driver and passengers go back to their plan'
);

select isnt_empty(
  $$ select * from day_plan where dpl_user_id = '22222222-2222-2222-2222-222222222222' $$,
  'the past days of someone else stay until they plan a day themselves'
);

delete from auth.users where id = '11111111-1111-1111-1111-111111111111';

select is_empty(
  $$ select * from typical_day where tpd_user_id = '11111111-1111-1111-1111-111111111111' $$,
  'the typical week goes with the account'
);

select is_empty(
  $$ select * from day_plan where dpl_user_id = '11111111-1111-1111-1111-111111111111' $$,
  'the planned days go with the account'
);

select * from finish();
rollback;
