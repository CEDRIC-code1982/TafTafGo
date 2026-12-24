-- Offering a trip from the app: a past day or departure is refused in the group's
-- time zone, a member drives one trip a day, and neither drives the day they ride
-- nor rides the day they drive, whatever the groups of the trips.
begin;
create extension if not exists pgtap with schema extensions;

select plan(15);

-- A zone where it is between 6:00 and 18:00 whenever the tests run: midnight of
-- its today is always past there, and 23:00 never yet.
select set_config(
  'test.daytime_zone',
  case when extract(hour from now() at time zone 'UTC') between 6 and 17 then 'UTC' else 'Etc/GMT-12' end,
  true
);
select set_config('test.today', (now() at time zone current_setting('test.daytime_zone'))::date::text, true);
-- Pago Pago (UTC-11) is 25 hours behind Kiritimati (UTC+14): its today is always
-- a past day in Kiritimati, and midnight of its tomorrow is always past there,
-- and never yet in Pago Pago.
select set_config('test.pago_pago_today', (now() at time zone 'Pacific/Pago_Pago')::date::text, true);

-- Fixtures, written as the table owner: group A (Alice, Bob, Chloé, Frank),
-- group B (Alice, Erin), group K in Kiritimati and group P in Pago Pago (Dan).
insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'alice@exemple.fr'),
  ('22222222-2222-2222-2222-222222222222', 'bob@exemple.fr'),
  ('33333333-3333-3333-3333-333333333333', 'chloe@exemple.fr'),
  ('44444444-4444-4444-4444-444444444444', 'dan@exemple.fr'),
  ('55555555-5555-5555-5555-555555555555', 'erin@exemple.fr'),
  ('66666666-6666-6666-6666-666666666666', 'frank@exemple.fr');

insert into carpool_group (cpg_id, cpg_name, cpg_time_zone) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'Groupe A', current_setting('test.daytime_zone')),
  ('bbbbbbbb-0000-0000-0000-000000000001', 'Groupe B', current_setting('test.daytime_zone')),
  ('cccccccc-0000-0000-0000-000000000001', 'Groupe K', 'Pacific/Kiritimati'),
  ('dddddddd-0000-0000-0000-000000000001', 'Groupe P', 'Pacific/Pago_Pago');

insert into member (mbr_id, mbr_group_id, mbr_user_id, mbr_role, mbr_joined_at, mbr_left_at) values
  ('a0000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'ADMIN', '2026-09-01', null),
  ('a0000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'MEMBER', '2026-09-01', null),
  ('a0000000-0000-0000-0000-000000000003', 'aaaaaaaa-0000-0000-0000-000000000001', '33333333-3333-3333-3333-333333333333', 'MEMBER', '2026-09-01', null),
  ('a0000000-0000-0000-0000-000000000004', 'aaaaaaaa-0000-0000-0000-000000000001', '66666666-6666-6666-6666-666666666666', 'MEMBER', '2026-09-01', null),
  ('b0000000-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'MEMBER', '2026-09-01', null),
  ('b0000000-0000-0000-0000-000000000002', 'bbbbbbbb-0000-0000-0000-000000000001', '55555555-5555-5555-5555-555555555555', 'ADMIN', '2026-09-01', null),
  ('c0000000-0000-0000-0000-000000000001', 'cccccccc-0000-0000-0000-000000000001', '44444444-4444-4444-4444-444444444444', 'ADMIN', '2026-09-01', null),
  ('d0000000-0000-0000-0000-000000000001', 'dddddddd-0000-0000-0000-000000000001', '44444444-4444-4444-4444-444444444444', 'ADMIN', '2026-09-01', null);

-- Tomorrow in group A: Bob drives Alice, Chloé drives nobody yet.
-- Tonight in group B: Erin drives nobody yet.
insert into trip (trp_id, trp_group_id, trp_driver_id, trp_date, trp_price_cents, trp_seats, trp_departure_time, trp_return_time) values
  ('e1000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', current_setting('test.today')::date + 1, 800, 3, '08:00', '18:00'),
  ('e1000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000003', current_setting('test.today')::date + 1, 800, 3, '08:00', '18:00'),
  ('e2000000-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000002', current_setting('test.today')::date, 600, 3, '23:00', '23:30');

insert into trip_member (tmb_trip_id, tmb_group_id, tmb_member_id) values
  ('e1000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001');

-- ---------------------------------------------------------------------------
-- Alice: member of groups A and B, passenger of Bob tomorrow
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claim.sub to '11111111-1111-1111-1111-111111111111';
set local request.jwt.claims to '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select throws_ok(
  $$ select public.create_trip('aaaaaaaa-0000-0000-0000-000000000001', current_setting('test.today')::date - 1, 800, 3, '08:00', '18:00') $$,
  'P0001', 'TRIP_PAST',
  'a trip is not offered for a past day'
);

select throws_ok(
  $$ select public.create_trip('aaaaaaaa-0000-0000-0000-000000000001', current_setting('test.today')::date - 1, 99, 3, '08:00', '18:00') $$,
  'P0001', 'INVALID_TRIP_PRICE',
  'the values of the trip are checked before its day'
);

select throws_ok(
  $$ select public.create_trip('aaaaaaaa-0000-0000-0000-000000000001', current_setting('test.today')::date, 800, 3, '00:00', '23:30') $$,
  'P0001', 'DEPARTURE_PAST',
  'a trip is not offered for today at a time already past'
);

select lives_ok(
  $$ select public.create_trip('aaaaaaaa-0000-0000-0000-000000000001', current_setting('test.today')::date, 800, 3, '23:00', '23:30') $$,
  'a trip is offered for today, as long as its departure is to come'
);

select throws_ok(
  $$ select public.create_trip('aaaaaaaa-0000-0000-0000-000000000001', current_setting('test.today')::date, 800, 3, '23:00', '23:30') $$,
  'P0001', 'ALREADY_DRIVING',
  'a member drives one trip a day in a group'
);

select throws_ok(
  $$ select public.create_trip('bbbbbbbb-0000-0000-0000-000000000001', current_setting('test.today')::date, 800, 3, '23:00', '23:30') $$,
  'P0001', 'ALREADY_DRIVING',
  'a member drives one trip a day, whatever the group'
);

select throws_ok(
  $$ select public.create_trip('bbbbbbbb-0000-0000-0000-000000000001', current_setting('test.today')::date + 1, 800, 3, '08:00', '18:00') $$,
  'P0001', 'ALREADY_RIDING',
  'a member does not drive the day they ride as a passenger, whatever the group'
);

select throws_ok(
  $$ select public.join_trip('e2000000-0000-0000-0000-000000000001', 600) $$,
  'P0001', 'ALREADY_DRIVING',
  'a member does not take a seat the day they drive in another group'
);

-- ---------------------------------------------------------------------------
-- Bob drives tomorrow; Frank does not
-- ---------------------------------------------------------------------------
set local request.jwt.claim.sub to '22222222-2222-2222-2222-222222222222';
set local request.jwt.claims to '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';

select throws_ok(
  $$ select public.join_trip('e1000000-0000-0000-0000-000000000002', 800) $$,
  'P0001', 'ALREADY_DRIVING',
  'a member does not take a seat the day they drive'
);

set local request.jwt.claim.sub to '66666666-6666-6666-6666-666666666666';
set local request.jwt.claims to '{"sub":"66666666-6666-6666-6666-666666666666","role":"authenticated"}';

select lives_ok(
  $$ select public.join_trip('e1000000-0000-0000-0000-000000000002', 800) $$,
  'a member who does not drive that day takes a seat'
);

-- ---------------------------------------------------------------------------
-- Dan: the day of a trip is the day of its group
-- ---------------------------------------------------------------------------
set local request.jwt.claim.sub to '44444444-4444-4444-4444-444444444444';
set local request.jwt.claims to '{"sub":"44444444-4444-4444-4444-444444444444","role":"authenticated"}';

select throws_ok(
  $$ select public.create_trip('cccccccc-0000-0000-0000-000000000001', current_setting('test.pago_pago_today')::date, 800, 3, '08:00', '18:00') $$,
  'P0001', 'TRIP_PAST',
  'today in Pago Pago is already past in a group of Kiritimati'
);

-- That midnight falls on the day before or on the same day in Kiritimati,
-- depending on when the tests run: either refusal is right.
select throws_matching(
  $$ select public.create_trip('cccccccc-0000-0000-0000-000000000001', current_setting('test.pago_pago_today')::date + 1, 800, 3, '00:00', '18:00') $$,
  '^(TRIP_PAST|DEPARTURE_PAST)$',
  'midnight of tomorrow in Pago Pago is already past in a group of Kiritimati'
);

select lives_ok(
  $$ select public.create_trip('dddddddd-0000-0000-0000-000000000001', current_setting('test.pago_pago_today')::date + 1, 800, 3, '00:00', '18:00') $$,
  'the same day and time is still to come in a group of Pago Pago'
);

select throws_ok(
  $$ select private.is_driving_on('44444444-4444-4444-4444-444444444444', current_setting('test.today')::date) $$,
  '42501', null,
  'the app cannot call the checks of create_trip and join_trip'
);

-- ---------------------------------------------------------------------------
-- Whoever writes the trip
-- ---------------------------------------------------------------------------
reset role;

select throws_ok(
  $$
    insert into trip (trp_group_id, trp_driver_id, trp_date, trp_price_cents, trp_seats, trp_departure_time, trp_return_time)
    values ('aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', current_setting('test.today')::date + 1, 800, 3, '08:00', '18:00')
  $$,
  '23505', null,
  'a membership drives one trip a day, whoever writes it'
);

select * from finish();
rollback;
