-- Changing and cancelling a trip: who may, until when, what no longer changes
-- once a passenger is aboard, what a new price asks of the next passenger, and
-- what a cancelled trip leaves behind it.
begin;
create extension if not exists pgtap with schema extensions;

select plan(54);

select set_config('test.today', (now() at time zone 'Europe/Paris')::date::text, true);
-- A zone where it is between 6:00 and 18:00 whenever the tests run: midnight of
-- its today is always past there, and 22:00 never yet.
select set_config(
  'test.daytime_zone',
  case when extract(hour from now() at time zone 'UTC') between 6 and 17 then 'UTC' else 'Etc/GMT-12' end,
  true
);
-- Pago Pago (UTC-11) is 25 hours behind Kiritimati (UTC+14): midnight of its
-- tomorrow is always past in Kiritimati, and never yet in Pago Pago.
select set_config('test.pago_pago_today', (now() at time zone 'Pacific/Pago_Pago')::date::text, true);

-- Fixtures, written as the table owner: group A (Alice, Bob, Chloé, Frank),
-- group B (Erin), group K in Kiritimati and group P in Pago Pago (Dan), group D
-- where it is daytime (Erin).
insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'alice@exemple.fr'),
  ('22222222-2222-2222-2222-222222222222', 'bob@exemple.fr'),
  ('33333333-3333-3333-3333-333333333333', 'chloe@exemple.fr'),
  ('44444444-4444-4444-4444-444444444444', 'dan@exemple.fr'),
  ('55555555-5555-5555-5555-555555555555', 'erin@exemple.fr'),
  ('66666666-6666-6666-6666-666666666666', 'frank@exemple.fr');

insert into carpool_group (cpg_id, cpg_name, cpg_time_zone) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'Groupe A', 'Europe/Paris'),
  ('bbbbbbbb-0000-0000-0000-000000000001', 'Groupe B', 'Europe/Paris'),
  ('cccccccc-0000-0000-0000-000000000001', 'Groupe K', 'Pacific/Kiritimati'),
  ('dddddddd-0000-0000-0000-000000000001', 'Groupe P', 'Pacific/Pago_Pago'),
  ('ffffffff-0000-0000-0000-000000000001', 'Groupe D', current_setting('test.daytime_zone'));

insert into member (mbr_id, mbr_group_id, mbr_user_id, mbr_role, mbr_joined_at, mbr_left_at) values
  ('a0000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'ADMIN', '2026-09-01', null),
  ('a0000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'MEMBER', '2026-09-01', null),
  ('a0000000-0000-0000-0000-000000000003', 'aaaaaaaa-0000-0000-0000-000000000001', '33333333-3333-3333-3333-333333333333', 'MEMBER', '2026-09-01', null),
  ('a0000000-0000-0000-0000-000000000004', 'aaaaaaaa-0000-0000-0000-000000000001', '66666666-6666-6666-6666-666666666666', 'MEMBER', '2026-09-01', null),
  ('b0000000-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000001', '55555555-5555-5555-5555-555555555555', 'ADMIN', '2026-09-01', null),
  ('c0000000-0000-0000-0000-000000000001', 'cccccccc-0000-0000-0000-000000000001', '44444444-4444-4444-4444-444444444444', 'ADMIN', '2026-09-01', null),
  ('d0000000-0000-0000-0000-000000000001', 'dddddddd-0000-0000-0000-000000000001', '44444444-4444-4444-4444-444444444444', 'ADMIN', '2026-09-01', null),
  ('f0000000-0000-0000-0000-000000000001', 'ffffffff-0000-0000-0000-000000000001', '55555555-5555-5555-5555-555555555555', 'ADMIN', '2026-09-01', null);

-- Trip 1, tomorrow: Alice drives Bob and Chloé. Trip 2, in 2 days: Alice drives
-- nobody yet. Trip 3, today at midnight: Alice has already left. Trip 4,
-- tomorrow, and trip 5, yesterday: Frank drives nobody.
-- Dan drives at midnight of the same day in Kiritimati and in Pago Pago. Erin
-- drives tonight in group D.
insert into trip (trp_id, trp_group_id, trp_driver_id, trp_date, trp_price_cents, trp_seats, trp_departure_time, trp_return_time) values
  ('e1000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', current_setting('test.today')::date + 1, 800, 3, '08:00', '18:00'),
  ('e1000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', current_setting('test.today')::date + 2, 800, 3, '08:00', '18:00'),
  ('e1000000-0000-0000-0000-000000000003', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', current_setting('test.today')::date, 800, 3, '00:00', '18:00'),
  ('e1000000-0000-0000-0000-000000000004', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000004', current_setting('test.today')::date + 1, 600, 3, '09:00', '17:00'),
  ('e1000000-0000-0000-0000-000000000005', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000004', current_setting('test.today')::date - 1, 600, 3, '09:00', '17:00'),
  ('e3000000-0000-0000-0000-000000000001', 'cccccccc-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', current_setting('test.pago_pago_today')::date + 1, 800, 3, '00:00', '18:00'),
  ('e4000000-0000-0000-0000-000000000001', 'dddddddd-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000001', current_setting('test.pago_pago_today')::date + 1, 800, 3, '00:00', '18:00'),
  ('e5000000-0000-0000-0000-000000000001', 'ffffffff-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000001', (now() at time zone current_setting('test.daytime_zone'))::date, 800, 3, '23:00', '23:30');

insert into trip_member (tmb_trip_id, tmb_group_id, tmb_member_id) values
  ('e1000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002'),
  ('e1000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000003');

-- ---------------------------------------------------------------------------
-- Signed out
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claim.sub to '';
set local request.jwt.claims to '';

select throws_ok(
  $$ select public.update_trip('e1000000-0000-0000-0000-000000000001', 800, 3, '08:30', '18:00') $$,
  'P0001', 'NOT_AUTHENTICATED',
  'changing a trip requires a signed-in user'
);

select throws_ok(
  $$ select public.cancel_trip('e1000000-0000-0000-0000-000000000001', '{}') $$,
  'P0001', 'NOT_AUTHENTICATED',
  'cancelling a trip requires a signed-in user'
);

-- ---------------------------------------------------------------------------
-- Bob, passenger of trip 1, and Erin, member of group B only
-- ---------------------------------------------------------------------------
set local request.jwt.claim.sub to '22222222-2222-2222-2222-222222222222';
set local request.jwt.claims to '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';

select throws_ok(
  $$ select public.update_trip('e1000000-0000-0000-0000-000000000001', 800, 3, '08:30', '18:00') $$,
  'P0001', 'NOT_DRIVER',
  'a passenger does not change the trip'
);

select throws_ok(
  $$ select public.cancel_trip('e1000000-0000-0000-0000-000000000001', '{}') $$,
  'P0001', 'NOT_DRIVER',
  'a passenger does not cancel the trip'
);

select throws_ok(
  $$ select public.join_trip('e1000000-0000-0000-0000-000000000004', 600) $$,
  'P0001', 'ALREADY_RIDING',
  'a member rides in one car a day'
);

select throws_ok(
  $$ select public.join_trip('e1000000-0000-0000-0000-000000000005', 600) $$,
  'P0001', 'TRIP_PAST',
  'a member does not take a seat on a trip of a past day'
);

set local request.jwt.claim.sub to '55555555-5555-5555-5555-555555555555';
set local request.jwt.claims to '{"sub":"55555555-5555-5555-5555-555555555555","role":"authenticated"}';

select throws_ok(
  $$ select public.update_trip('e1000000-0000-0000-0000-000000000001', 800, 3, '08:30', '18:00') $$,
  'P0001', 'TRIP_NOT_FOUND',
  'a member of another group does not find the trip to change'
);

select throws_ok(
  $$ select public.cancel_trip('e1000000-0000-0000-0000-000000000001', '{}') $$,
  'P0001', 'TRIP_NOT_FOUND',
  'a member of another group does not find the trip to cancel'
);

-- ---------------------------------------------------------------------------
-- Erin moves her trip of tonight, in group D
-- ---------------------------------------------------------------------------
select throws_ok(
  $$ select public.update_trip('e5000000-0000-0000-0000-000000000001', 800, 3, '00:00', '23:30') $$,
  'P0001', 'DEPARTURE_PAST',
  'a trip that has not left yet is not moved to a time already past'
);

select lives_ok(
  $$ select public.update_trip('e5000000-0000-0000-0000-000000000001', 800, 3, '22:00', '23:30') $$,
  'a trip of today leaves earlier, as long as that time is to come'
);

-- ---------------------------------------------------------------------------
-- Alice changes her trips
-- ---------------------------------------------------------------------------
set local request.jwt.claim.sub to '11111111-1111-1111-1111-111111111111';
set local request.jwt.claims to '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select throws_ok(
  $$ select public.update_trip('e9999999-0000-0000-0000-000000000001', 800, 3, '08:30', '18:00') $$,
  'P0001', 'TRIP_NOT_FOUND',
  'a trip that does not exist is reported as missing'
);

select throws_ok(
  $$ select public.update_trip('e1000000-0000-0000-0000-000000000002', 99, 3, '08:00', '18:00') $$,
  'P0001', 'INVALID_TRIP_PRICE',
  'a trip still costs 1 € at least once changed'
);

select throws_ok(
  $$ select public.update_trip('e1000000-0000-0000-0000-000000000002', 3001, 3, '08:00', '18:00') $$,
  'P0001', 'INVALID_TRIP_PRICE',
  'a trip still costs 30 € at most once changed'
);

select throws_ok(
  $$ select public.update_trip('e1000000-0000-0000-0000-000000000002', 800, 9, '08:00', '18:00') $$,
  'P0001', 'INVALID_SEATS',
  'a trip still offers 8 seats at most once changed'
);

select throws_ok(
  $$ select public.update_trip('e1000000-0000-0000-0000-000000000002', 800, 3, '18:00', '08:00') $$,
  'P0001', 'INVALID_TRIP_TIMES',
  'a trip still comes back after it leaves once changed'
);

select throws_ok(
  $$ select public.update_trip('e1000000-0000-0000-0000-000000000001', 900, 3, '08:00', '18:00') $$,
  'P0001', 'PRICE_LOCKED',
  'the price no longer changes once a passenger is aboard'
);

select throws_ok(
  $$ select public.update_trip('e1000000-0000-0000-0000-000000000001', 800, 1, '08:00', '18:00') $$,
  'P0001', 'SEATS_TAKEN',
  'the seats do not go below the passengers aboard'
);

select lives_ok(
  $$ select public.update_trip('e1000000-0000-0000-0000-000000000001', 800, 2, '08:30', '17:30') $$,
  'the times and the seats change with passengers aboard'
);

select results_eq(
  $$
    select trp_price_cents, trp_seats, trp_departure_time, trp_return_time
    from trip where trp_id = 'e1000000-0000-0000-0000-000000000001'
  $$,
  $$ values (800, 2, '08:30'::time, '17:30'::time) $$,
  'the trip keeps its price, with its new seats and times'
);

select lives_ok(
  $$ select public.update_trip('e1000000-0000-0000-0000-000000000002', 1250, 1, '07:15', '16:45') $$,
  'the price changes while nobody is aboard'
);

select results_eq(
  $$
    select trp_group_id, trp_date, trp_price_cents, trp_seats, trp_departure_time, trp_return_time
    from trip where trp_id = 'e1000000-0000-0000-0000-000000000002'
  $$,
  $$
    values (
      'aaaaaaaa-0000-0000-0000-000000000001'::uuid, current_setting('test.today')::date + 2,
      1250, 1, '07:15'::time, '16:45'::time
    )
  $$,
  'the trip stays in its group and on its day'
);

select throws_ok(
  $$ select public.update_trip('e1000000-0000-0000-0000-000000000003', 800, 3, '23:00', '23:30') $$,
  'P0001', 'TRIP_PAST',
  'a trip no longer changes once it has left, even on its day'
);

select throws_ok(
  $$ select public.cancel_trip('e1000000-0000-0000-0000-000000000003', '{}') $$,
  'P0001', 'TRIP_PAST',
  'a trip is no longer cancelled once it has left, even on its day'
);

-- ---------------------------------------------------------------------------
-- Dan: a trip leaves at the time of its group
-- ---------------------------------------------------------------------------
set local request.jwt.claim.sub to '44444444-4444-4444-4444-444444444444';
set local request.jwt.claims to '{"sub":"44444444-4444-4444-4444-444444444444","role":"authenticated"}';

select throws_ok(
  $$ select public.update_trip('e3000000-0000-0000-0000-000000000001', 800, 3, '08:00', '18:00') $$,
  'P0001', 'TRIP_PAST',
  'the trip has already left in Kiritimati'
);

select lives_ok(
  $$ select public.update_trip('e4000000-0000-0000-0000-000000000001', 800, 3, '08:00', '18:00') $$,
  'the trip of the same day and time has not left yet in Pago Pago'
);

-- ---------------------------------------------------------------------------
-- Alice cancels trip 1, then drives again that day
-- ---------------------------------------------------------------------------
set local request.jwt.claim.sub to '11111111-1111-1111-1111-111111111111';
set local request.jwt.claims to '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select throws_ok(
  $$
    select public.cancel_trip(
      'e1000000-0000-0000-0000-000000000001',
      '{a0000000-0000-0000-0000-000000000002}'
    )
  $$,
  'P0001', 'PASSENGER_JOINED',
  'a driver does not cancel their trip when someone they do not name is aboard'
);

select throws_ok(
  $$ select public.cancel_trip('e1000000-0000-0000-0000-000000000001', null) $$,
  'P0001', 'PASSENGER_JOINED',
  'a driver does not cancel their trip without naming its passengers'
);

-- Frank is named although he is not aboard: he could have left since.
select lives_ok(
  $$
    select public.cancel_trip(
      'e1000000-0000-0000-0000-000000000001',
      '{a0000000-0000-0000-0000-000000000002,a0000000-0000-0000-0000-000000000003,a0000000-0000-0000-0000-000000000004}'
    )
  $$,
  'a driver cancels their trip, even with passengers aboard'
);

select throws_ok(
  $$ select public.cancel_trip('e1000000-0000-0000-0000-000000000001', '{}') $$,
  'P0001', 'TRIP_CANCELLED',
  'a trip is cancelled once'
);

select throws_ok(
  $$ select public.update_trip('e1000000-0000-0000-0000-000000000001', 800, 3, '08:00', '18:00') $$,
  'P0001', 'TRIP_CANCELLED',
  'a cancelled trip no longer changes'
);

select is_empty(
  $$
    select trip_id
    from public.list_my_trips(current_setting('test.today')::date + 1, current_setting('test.today')::date + 1)
    where trip_id = 'e1000000-0000-0000-0000-000000000001'
  $$,
  'the driver no longer reads the trip they cancelled'
);

select lives_ok(
  $$ select public.create_trip('aaaaaaaa-0000-0000-0000-000000000001', current_setting('test.today')::date + 1, 700, 2, '10:00', '19:00') $$,
  'the driver offers another trip the day of the one they cancelled'
);

select throws_ok(
  $$ select public.create_trip('aaaaaaaa-0000-0000-0000-000000000001', current_setting('test.today')::date + 1, 700, 2, '10:00', '19:00') $$,
  'P0001', 'ALREADY_DRIVING',
  'the driver still drives one trip a day'
);

-- ---------------------------------------------------------------------------
-- Bob, passenger of the cancelled trip
-- ---------------------------------------------------------------------------
set local request.jwt.claim.sub to '22222222-2222-2222-2222-222222222222';
set local request.jwt.claims to '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';

select results_eq(
  $$
    select is_cancelled, jsonb_array_length(passengers)
    from public.list_my_trips(current_setting('test.today')::date + 1, current_setting('test.today')::date + 1)
    where trip_id = 'e1000000-0000-0000-0000-000000000001'
  $$,
  $$ values (true, 2) $$,
  'a passenger reads that their trip is cancelled'
);

select is(
  (select count(*) from trip where trp_id = 'e1000000-0000-0000-0000-000000000001'),
  1::bigint,
  'a passenger still reads the cancelled trip in its table'
);

select is(
  (select count(*) from trip_member where tmb_trip_id = 'e1000000-0000-0000-0000-000000000001'),
  2::bigint,
  'a passenger still reads who was aboard the cancelled trip'
);

select results_eq(
  $$
    select is_cancelled
    from public.list_my_trips(current_setting('test.today')::date + 1, current_setting('test.today')::date + 1)
    where trip_id = 'e1000000-0000-0000-0000-000000000004'
  $$,
  $$ values (false) $$,
  'a trip that stands is not read as cancelled'
);

select throws_ok(
  $$ select public.leave_trip('e1000000-0000-0000-0000-000000000001') $$,
  'P0001', 'TRIP_CANCELLED',
  'there is no seat to give up on a cancelled trip'
);

select lives_ok(
  $$ select public.join_trip('e1000000-0000-0000-0000-000000000004', 600) $$,
  'a passenger of a cancelled trip takes a seat in another car that day'
);

-- Chloé, passenger of the cancelled trip too, drives that day instead.
set local request.jwt.claim.sub to '33333333-3333-3333-3333-333333333333';
set local request.jwt.claims to '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';

select lives_ok(
  $$ select public.create_trip('aaaaaaaa-0000-0000-0000-000000000001', current_setting('test.today')::date + 1, 700, 2, '10:00', '19:00') $$,
  'a passenger of a cancelled trip may drive that day'
);

-- ---------------------------------------------------------------------------
-- Frank, who was not on the cancelled trip
-- ---------------------------------------------------------------------------
set local request.jwt.claim.sub to '66666666-6666-6666-6666-666666666666';
set local request.jwt.claims to '{"sub":"66666666-6666-6666-6666-666666666666","role":"authenticated"}';

select is_empty(
  $$
    select trip_id
    from public.list_my_trips(current_setting('test.today')::date + 1, current_setting('test.today')::date + 1)
    where trip_id = 'e1000000-0000-0000-0000-000000000001'
  $$,
  'a member who was not aboard no longer reads a cancelled trip'
);

select is_empty(
  $$ select trp_id from trip where trp_id = 'e1000000-0000-0000-0000-000000000001' $$,
  'nor do they read it in its table'
);

select is_empty(
  $$ select tmb_member_id from trip_member where tmb_trip_id = 'e1000000-0000-0000-0000-000000000001' $$,
  'nor do they read who was aboard'
);

select throws_ok(
  $$ select public.join_trip('e1000000-0000-0000-0000-000000000001', 800) $$,
  'P0001', 'TRIP_CANCELLED',
  'nobody takes a seat on a cancelled trip'
);

-- Alice has moved trip 2 from 800 to 1250 cents since Frank read it.
select throws_ok(
  $$ select public.join_trip('e1000000-0000-0000-0000-000000000002', 800) $$,
  'P0001', 'PRICE_CHANGED',
  'a passenger does not get in at a price that has changed since they saw it'
);

select throws_ok(
  $$ select public.join_trip('e1000000-0000-0000-0000-000000000002', null) $$,
  'P0001', 'PRICE_CHANGED',
  'a passenger does not get in without the price they saw'
);

select is(
  (select count(*) from trip_member where tmb_trip_id = 'e1000000-0000-0000-0000-000000000002'),
  0::bigint,
  'a refused price leaves nobody aboard'
);

select lives_ok(
  $$ select public.join_trip('e1000000-0000-0000-0000-000000000002', 1250) $$,
  'a passenger gets in at the price that counts'
);

select throws_ok(
  $$ select private.lock_driven_trip('66666666-6666-6666-6666-666666666666', 'e1000000-0000-0000-0000-000000000004') $$,
  '42501', null,
  'the app cannot call the check of update_trip and cancel_trip'
);

-- ---------------------------------------------------------------------------
-- Anonymous client
-- ---------------------------------------------------------------------------
reset role;
set local role anon;

select throws_ok(
  $$ select public.update_trip('e1000000-0000-0000-0000-000000000002', 800, 3, '08:00', '18:00') $$,
  '42501', null,
  'an anonymous client cannot change a trip'
);

select throws_ok(
  $$ select public.cancel_trip('e1000000-0000-0000-0000-000000000002', '{}') $$,
  '42501', null,
  'an anonymous client cannot cancel a trip'
);

-- ---------------------------------------------------------------------------
-- What the database keeps
-- ---------------------------------------------------------------------------
reset role;

select is(
  (select count(*) from trip_member where tmb_trip_id = 'e1000000-0000-0000-0000-000000000001'),
  2::bigint,
  'a cancelled trip keeps its passengers'
);

select isnt(
  (select trp_cancelled_at from trip where trp_id = 'e1000000-0000-0000-0000-000000000001'),
  null,
  'a cancelled trip keeps the time it was cancelled at'
);

select hasnt_function(
  'public', 'join_trip', array['uuid'],
  'no join_trip is left that takes a seat without the price seen'
);

select * from finish();
rollback;
