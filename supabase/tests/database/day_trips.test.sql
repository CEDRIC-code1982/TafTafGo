-- The trips of a day: their times, leaving a trip with leave_trip, and reading
-- the trips of a period with list_my_trips, with the error code the app receives.
begin;
create extension if not exists pgtap with schema extensions;

select plan(26);

-- The zone of both groups, where it is between 6:00 and 18:00 whenever the tests
-- run: a trip that leaves at 23:00 today never has yet.
select set_config(
  'test.daytime_zone',
  case when extract(hour from now() at time zone 'UTC') between 6 and 17 then 'UTC' else 'Etc/GMT-12' end,
  true
);
-- Today, in the time zone of both groups: the dates of the fixtures follow it, so
-- that a trip of yesterday stays in the past whatever day the tests run.
select set_config('test.today', (now() at time zone current_setting('test.daytime_zone'))::date::text, true);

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
  ('44444444-4444-4444-4444-444444444444', 'David');

insert into carpool_group (cpg_id, cpg_name, cpg_time_zone) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'Groupe A', current_setting('test.daytime_zone')),
  ('bbbbbbbb-0000-0000-0000-000000000001', 'Groupe B', current_setting('test.daytime_zone'));

insert into member (mbr_id, mbr_group_id, mbr_user_id, mbr_role, mbr_joined_at, mbr_left_at) values
  ('a0000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'ADMIN', '2026-09-01', null),
  ('a0000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'MEMBER', '2026-09-01', null),
  ('a0000000-0000-0000-0000-000000000003', 'aaaaaaaa-0000-0000-0000-000000000001', '33333333-3333-3333-3333-333333333333', 'MEMBER', '2026-09-01', '2026-11-30'),
  ('b0000000-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000001', '44444444-4444-4444-4444-444444444444', 'ADMIN', '2026-09-01', null);

-- Trip 1, tonight: Alice drives Bob, then Chloé (who joined before leaving the group).
-- Trip 2, yesterday: Bob drives Alice. Trip 3, tomorrow: Alice drives Bob.
-- Trip 4, today in group B: David drives alone.
insert into trip (trp_id, trp_group_id, trp_driver_id, trp_date, trp_price_cents, trp_seats, trp_departure_time, trp_return_time) values
  ('c1000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', current_setting('test.today')::date, 800, 3, '23:05', '23:45'),
  ('c1000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', current_setting('test.today')::date - 1, 600, 2, '07:30', '17:00'),
  ('c1000000-0000-0000-0000-000000000003', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', current_setting('test.today')::date + 1, 800, 3, '08:00', '18:00'),
  ('c2000000-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000001', current_setting('test.today')::date, 600, 3, '07:45', '16:30');

insert into trip_member (tmb_trip_id, tmb_group_id, tmb_member_id, tmb_joined_at) values
  ('c1000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', '2026-11-01 08:00+00'),
  ('c1000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000003', '2026-11-02 08:00+00'),
  ('c1000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', '2026-11-01 08:00+00'),
  ('c1000000-0000-0000-0000-000000000003', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', '2026-11-01 08:00+00');

-- ---------------------------------------------------------------------------
-- Trip times, whoever writes them
-- ---------------------------------------------------------------------------
select throws_ok(
  $$
    insert into trip (trp_group_id, trp_driver_id, trp_date, trp_price_cents, trp_seats, trp_departure_time, trp_return_time)
    values ('aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', '2026-12-22', 800, 3, '18:00', '18:00')
  $$,
  '23514', null,
  'a trip comes back after it leaves, whoever writes it'
);

-- ---------------------------------------------------------------------------
-- Signed out
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claim.sub to '';
set local request.jwt.claims to '';

select throws_ok(
  $$ select public.leave_trip('c1000000-0000-0000-0000-000000000001') $$,
  'P0001', 'NOT_AUTHENTICATED',
  'a signed-out caller cannot leave a trip'
);

select throws_ok(
  $$ select * from public.list_my_trips(current_setting('test.today')::date, current_setting('test.today')::date) $$,
  'P0001', 'NOT_AUTHENTICATED',
  'a signed-out caller cannot read trips'
);

-- ---------------------------------------------------------------------------
-- Alice, driver of trips 1 and 3, passenger of yesterday's trip 2
-- ---------------------------------------------------------------------------
set local request.jwt.claim.sub to '11111111-1111-1111-1111-111111111111';
set local request.jwt.claims to '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select throws_ok(
  $$ select public.create_trip('aaaaaaaa-0000-0000-0000-000000000001', '2026-12-22', 800, 3, '18:00', '08:00') $$,
  'P0001', 'INVALID_TRIP_TIMES',
  'a trip cannot come back before it leaves'
);

select throws_ok(
  $$ select public.create_trip('aaaaaaaa-0000-0000-0000-000000000001', '2026-12-22', 800, 3, null, '18:00') $$,
  'P0001', 'INVALID_TRIP_TIMES',
  'a trip has a departure time'
);

select throws_ok(
  $$ select public.leave_trip('c1000000-0000-0000-0000-000000000001') $$,
  'P0001', 'NOT_ON_TRIP',
  'the driver has no seat to give up'
);

select throws_ok(
  $$ select public.leave_trip('c1000000-0000-0000-0000-000000000002') $$,
  'P0001', 'TRIP_PAST',
  'a passenger cannot leave a trip of a past day'
);

-- ---------------------------------------------------------------------------
-- Bob, passenger of trips 1 and 3
-- ---------------------------------------------------------------------------
set local request.jwt.claim.sub to '22222222-2222-2222-2222-222222222222';
set local request.jwt.claims to '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';

select results_eq(
  $$
    select trip_id, group_name, trip_date, departure_time, return_time, price_cents, seats,
      driver_member_id, driver_first_name, is_driver_me
    from public.list_my_trips(current_setting('test.today')::date, current_setting('test.today')::date + 1)
  $$,
  $$
    values
      ('c1000000-0000-0000-0000-000000000001'::uuid, 'Groupe A'::text, current_setting('test.today')::date,
        '23:05'::text, '23:45'::text, 800, 3, 'a0000000-0000-0000-0000-000000000001'::uuid, 'Alice'::text, false),
      ('c1000000-0000-0000-0000-000000000003'::uuid, 'Groupe A'::text, current_setting('test.today')::date + 1,
        '08:00'::text, '18:00'::text, 800, 3, 'a0000000-0000-0000-0000-000000000001'::uuid, 'Alice'::text, false)
  $$,
  'a member reads the trips of the period in their groups, and no other'
);

select is(
  (
    select passengers
    from public.list_my_trips(current_setting('test.today')::date, current_setting('test.today')::date)
    where trip_id = 'c1000000-0000-0000-0000-000000000001'
  ),
  '[
    {"member_id": "a0000000-0000-0000-0000-000000000002", "first_name": "Bob", "is_me": true},
    {"member_id": "a0000000-0000-0000-0000-000000000003", "first_name": "Chloé", "is_me": false}
  ]'::jsonb,
  'the passengers come in the order they joined, former members included, with their first names'
);

select throws_ok(
  $$ select * from public.list_my_trips(null, current_setting('test.today')::date) $$,
  'P0001', 'INVALID_PERIOD',
  'a period has a start'
);

select throws_ok(
  $$ select * from public.list_my_trips(current_setting('test.today')::date, current_setting('test.today')::date - 1) $$,
  'P0001', 'INVALID_PERIOD',
  'a period runs forward'
);

select throws_ok(
  $$ select * from public.list_my_trips(current_setting('test.today')::date, current_setting('test.today')::date + 31) $$,
  'P0001', 'INVALID_PERIOD',
  'a period lasts 31 days at most'
);

select lives_ok(
  $$ select * from public.list_my_trips(current_setting('test.today')::date, current_setting('test.today')::date + 30) $$,
  'a period of 31 days is read'
);

select throws_ok(
  $$ select public.leave_trip('c2000000-0000-0000-0000-000000000001') $$,
  'P0001', 'TRIP_NOT_FOUND',
  'a trip of another group is reported as missing'
);

select throws_ok(
  $$ select public.leave_trip('c9999999-0000-0000-0000-000000000001') $$,
  'P0001', 'TRIP_NOT_FOUND',
  'a trip that does not exist is reported as missing'
);

select lives_ok(
  $$ select public.leave_trip('c1000000-0000-0000-0000-000000000003') $$,
  'a passenger leaves a trip of a coming day'
);

select is(
  (
    select passengers
    from public.list_my_trips(current_setting('test.today')::date + 1, current_setting('test.today')::date + 1)
  ),
  '[]'::jsonb,
  'the seat given up is free again'
);

select throws_ok(
  $$ select public.leave_trip('c1000000-0000-0000-0000-000000000003') $$,
  'P0001', 'NOT_ON_TRIP',
  'a member cannot leave a trip they are not on'
);

select lives_ok(
  $$ select public.leave_trip('c1000000-0000-0000-0000-000000000001') $$,
  'a passenger leaves a trip on its day, as long as it has not left'
);

select lives_ok(
  $$ select public.join_trip('c1000000-0000-0000-0000-000000000001', 800) $$,
  'a passenger who left a trip can join it again'
);

-- ---------------------------------------------------------------------------
-- Chloé, who left group A
-- ---------------------------------------------------------------------------
set local request.jwt.claim.sub to '33333333-3333-3333-3333-333333333333';
set local request.jwt.claims to '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';

select throws_ok(
  $$ select public.leave_trip('c1000000-0000-0000-0000-000000000001') $$,
  'P0001', 'TRIP_NOT_FOUND',
  'a former member cannot leave a trip of their former group'
);

select is_empty(
  $$ select trip_id from public.list_my_trips(current_setting('test.today')::date, current_setting('test.today')::date) $$,
  'a former member no longer reads the trips of their former group'
);

-- ---------------------------------------------------------------------------
-- David, driver of trip 4 in group B
-- ---------------------------------------------------------------------------
set local request.jwt.claim.sub to '44444444-4444-4444-4444-444444444444';
set local request.jwt.claims to '{"sub":"44444444-4444-4444-4444-444444444444","role":"authenticated"}';

select results_eq(
  $$
    select trip_id, driver_first_name, is_driver_me, passengers
    from public.list_my_trips(current_setting('test.today')::date, current_setting('test.today')::date)
  $$,
  $$ values ('c2000000-0000-0000-0000-000000000001'::uuid, 'David'::text, true, '[]'::jsonb) $$,
  'the driver reads their own trip, without passengers yet, and none of another group'
);

-- ---------------------------------------------------------------------------
-- Eve, who belongs to no group
-- ---------------------------------------------------------------------------
set local request.jwt.claim.sub to '55555555-5555-5555-5555-555555555555';
set local request.jwt.claims to '{"sub":"55555555-5555-5555-5555-555555555555","role":"authenticated"}';

select is_empty(
  $$ select trip_id from public.list_my_trips(current_setting('test.today')::date, current_setting('test.today')::date) $$,
  'a user without a group reads no trip'
);

-- ---------------------------------------------------------------------------
-- Anonymous client
-- ---------------------------------------------------------------------------
reset role;
set local role anon;

select throws_ok(
  $$ select public.leave_trip('c1000000-0000-0000-0000-000000000001') $$,
  '42501', null,
  'an anonymous client cannot leave a trip'
);

select throws_ok(
  $$ select * from public.list_my_trips('2026-12-21', '2026-12-21') $$,
  '42501', null,
  'an anonymous client cannot read trips'
);

select * from finish();
rollback;
