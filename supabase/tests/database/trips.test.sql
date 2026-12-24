-- Offering and joining trips: every rule of create_trip and join_trip, with the
-- error code the app receives, and the constraints that hold even for the server.
begin;
create extension if not exists pgtap with schema extensions;

select plan(36);

-- The trips offered here are for coming days: create_trip refuses a past day.
select set_config('test.today', (now() at time zone 'Europe/Paris')::date::text, true);

-- Fixtures, written as the table owner: group A (Alice, Bob, Chloé who left,
-- Frank, Gaby), group B (David), Eve belongs to no group.
insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'alice@exemple.fr'),
  ('22222222-2222-2222-2222-222222222222', 'bob@exemple.fr'),
  ('33333333-3333-3333-3333-333333333333', 'chloe@exemple.fr'),
  ('44444444-4444-4444-4444-444444444444', 'david@exemple.fr'),
  ('55555555-5555-5555-5555-555555555555', 'eve@exemple.fr'),
  ('66666666-6666-6666-6666-666666666666', 'frank@exemple.fr'),
  ('77777777-7777-7777-7777-777777777777', 'gaby@exemple.fr');

insert into carpool_group (cpg_id, cpg_name) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'Groupe A'),
  ('bbbbbbbb-0000-0000-0000-000000000001', 'Groupe B');

insert into member (mbr_id, mbr_group_id, mbr_user_id, mbr_role, mbr_joined_at, mbr_left_at) values
  ('a0000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'ADMIN', '2026-09-01', null),
  ('a0000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'MEMBER', '2026-09-01', null),
  ('a0000000-0000-0000-0000-000000000003', 'aaaaaaaa-0000-0000-0000-000000000001', '33333333-3333-3333-3333-333333333333', 'MEMBER', '2026-09-01', '2026-11-30'),
  ('a0000000-0000-0000-0000-000000000004', 'aaaaaaaa-0000-0000-0000-000000000001', '66666666-6666-6666-6666-666666666666', 'MEMBER', '2026-09-01', null),
  ('a0000000-0000-0000-0000-000000000005', 'aaaaaaaa-0000-0000-0000-000000000001', '77777777-7777-7777-7777-777777777777', 'MEMBER', '2026-09-01', null),
  ('b0000000-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000001', '44444444-4444-4444-4444-444444444444', 'ADMIN', '2026-09-01', null);

-- Alice drives trip 1 (2 seats) in group A, on a coming day: join_trip refuses a past one.
insert into trip (trp_id, trp_group_id, trp_driver_id, trp_date, trp_price_cents, trp_seats, trp_departure_time, trp_return_time) values
  ('c1000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', current_setting('test.today')::date + 4, 800, 2, '08:00', '18:00');

-- ---------------------------------------------------------------------------
-- Signed out
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claim.sub to '';
set local request.jwt.claims to '';

select throws_ok(
  $$ select public.create_trip('aaaaaaaa-0000-0000-0000-000000000001', '2026-12-22', 800, 3, '08:00', '18:00') $$,
  'P0001', 'NOT_AUTHENTICATED',
  'offering a trip requires a signed-in user'
);

select throws_ok(
  $$ select public.join_trip('c1000000-0000-0000-0000-000000000001', 800) $$,
  'P0001', 'NOT_AUTHENTICATED',
  'joining a trip requires a signed-in user'
);

-- ---------------------------------------------------------------------------
-- Offering a trip
-- ---------------------------------------------------------------------------
-- Eve belongs to no group.
set local request.jwt.claim.sub to '55555555-5555-5555-5555-555555555555';
set local request.jwt.claims to '{"sub":"55555555-5555-5555-5555-555555555555","role":"authenticated"}';

select throws_ok(
  $$ select public.create_trip('aaaaaaaa-0000-0000-0000-000000000001', '2026-12-22', 800, 3, '08:00', '18:00') $$,
  'P0001', 'NOT_MEMBER',
  'a user outside the group cannot offer a trip in it'
);

-- Chloé left group A.
set local request.jwt.claim.sub to '33333333-3333-3333-3333-333333333333';
set local request.jwt.claims to '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';

select throws_ok(
  $$ select public.create_trip('aaaaaaaa-0000-0000-0000-000000000001', '2026-12-22', 800, 3, '08:00', '18:00') $$,
  'P0001', 'NOT_MEMBER',
  'a former member cannot offer a trip in the group'
);

-- Alice, active member of group A.
set local request.jwt.claim.sub to '11111111-1111-1111-1111-111111111111';
set local request.jwt.claims to '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select throws_ok(
  $$ select public.create_trip('bbbbbbbb-0000-0000-0000-000000000001', '2026-12-22', 800, 3, '08:00', '18:00') $$,
  'P0001', 'NOT_MEMBER',
  'a member of a group cannot offer a trip in another group'
);

select throws_ok(
  $$ select public.create_trip('aaaaaaaa-0000-0000-0000-000000000001', null, 800, 3, '08:00', '18:00') $$,
  'P0001', 'INVALID_TRIP_DATE',
  'a trip has a date'
);

select throws_ok(
  $$ select public.create_trip('aaaaaaaa-0000-0000-0000-000000000001', '2026-12-22', 99, 3, '08:00', '18:00') $$,
  'P0001', 'INVALID_TRIP_PRICE',
  'a trip costs 1 € at least'
);

select throws_ok(
  $$ select public.create_trip('aaaaaaaa-0000-0000-0000-000000000001', '2026-12-22', 3001, 3, '08:00', '18:00') $$,
  'P0001', 'INVALID_TRIP_PRICE',
  'a trip costs 30 € at most'
);

select throws_ok(
  $$ select public.create_trip('aaaaaaaa-0000-0000-0000-000000000001', '2026-12-22', null, 3, '08:00', '18:00') $$,
  'P0001', 'INVALID_TRIP_PRICE',
  'a trip has a price'
);

select throws_ok(
  $$ select public.create_trip('aaaaaaaa-0000-0000-0000-000000000001', '2026-12-22', 800, 0, '08:00', '18:00') $$,
  'P0001', 'INVALID_SEATS',
  'a trip offers one passenger seat at least'
);

select throws_ok(
  $$ select public.create_trip('aaaaaaaa-0000-0000-0000-000000000001', '2026-12-22', 800, 9, '08:00', '18:00') $$,
  'P0001', 'INVALID_SEATS',
  'a trip offers 8 passenger seats at most: 9 participants with the driver'
);

select lives_ok(
  $$ select public.create_trip('aaaaaaaa-0000-0000-0000-000000000001', current_setting('test.today')::date + 1, 100, 1, '08:00', '18:00') $$,
  'a trip at 1 € with one seat is accepted'
);

select lives_ok(
  $$ select public.create_trip('aaaaaaaa-0000-0000-0000-000000000001', current_setting('test.today')::date + 2, 3000, 8, '08:00', '18:00') $$,
  'a trip at 30 € with 8 seats is accepted'
);

select results_eq(
  $$
    select trp_group_id, trp_driver_id, trp_date, trp_price_cents, trp_seats
    from trip where trp_date = current_setting('test.today')::date + 1
  $$,
  $$
    values (
      'aaaaaaaa-0000-0000-0000-000000000001'::uuid,
      'a0000000-0000-0000-0000-000000000001'::uuid,
      current_setting('test.today')::date + 1,
      100,
      1
    )
  $$,
  'the caller drives the trip they offer, in the group, day, price and seats given'
);

-- The returned id is kept in a setting: a statement does not see the rows that
-- a function it calls inserts.
select lives_ok(
  $$ select set_config('test.trip_id', public.create_trip('aaaaaaaa-0000-0000-0000-000000000001', current_setting('test.today')::date + 3, 800, 3, '08:00', '18:00')::text, true) $$,
  'a member offers a trip'
);

select is(
  current_setting('test.trip_id')::uuid,
  (select trp_id from trip where trp_date = current_setting('test.today')::date + 3),
  'create_trip returns the id of the new trip'
);

select is_empty(
  $$ select 1 from trip_member tm join trip t on t.trp_id = tm.tmb_trip_id where t.trp_date > current_setting('test.today')::date $$,
  'a new trip has no passenger yet'
);

-- ---------------------------------------------------------------------------
-- Joining trip 1 (2 seats, driven by Alice)
-- ---------------------------------------------------------------------------
select throws_ok(
  $$ select public.join_trip('c1000000-0000-0000-0000-000000000001', 800) $$,
  'P0001', 'ALREADY_ON_TRIP',
  'the driver does not take a passenger seat'
);

-- Bob.
set local request.jwt.claim.sub to '22222222-2222-2222-2222-222222222222';
set local request.jwt.claims to '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';

select lives_ok(
  $$ select public.join_trip('c1000000-0000-0000-0000-000000000001', 800) $$,
  'a member of the group joins a trip with a free seat'
);

select throws_ok(
  $$ select public.join_trip('c1000000-0000-0000-0000-000000000001', 800) $$,
  'P0001', 'ALREADY_ON_TRIP',
  'a passenger cannot take a second seat on the same trip'
);

select throws_ok(
  $$ select public.join_trip('c9999999-0000-0000-0000-000000000001', 800) $$,
  'P0001', 'TRIP_NOT_FOUND',
  'a trip that does not exist is not found'
);

-- Frank takes the last seat.
set local request.jwt.claim.sub to '66666666-6666-6666-6666-666666666666';
set local request.jwt.claims to '{"sub":"66666666-6666-6666-6666-666666666666","role":"authenticated"}';

select lives_ok(
  $$ select public.join_trip('c1000000-0000-0000-0000-000000000001', 800) $$,
  'a member takes the last seat'
);

-- Gaby finds the trip full.
set local request.jwt.claim.sub to '77777777-7777-7777-7777-777777777777';
set local request.jwt.claims to '{"sub":"77777777-7777-7777-7777-777777777777","role":"authenticated"}';

select throws_ok(
  $$ select public.join_trip('c1000000-0000-0000-0000-000000000001', 800) $$,
  'P0001', 'TRIP_FULL',
  'a member cannot join a trip whose seats are all taken'
);

select results_eq(
  $$ select tmb_member_id, tmb_group_id from trip_member where tmb_trip_id = 'c1000000-0000-0000-0000-000000000001' order by tmb_member_id $$,
  $$
    values
      ('a0000000-0000-0000-0000-000000000002'::uuid, 'aaaaaaaa-0000-0000-0000-000000000001'::uuid),
      ('a0000000-0000-0000-0000-000000000004'::uuid, 'aaaaaaaa-0000-0000-0000-000000000001'::uuid)
  $$,
  'the trip keeps its two passengers, in the group of the trip'
);

-- Chloé left group A.
set local request.jwt.claim.sub to '33333333-3333-3333-3333-333333333333';
set local request.jwt.claims to '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';

select throws_ok(
  $$ select public.join_trip('c1000000-0000-0000-0000-000000000001', 800) $$,
  'P0001', 'TRIP_NOT_FOUND',
  'a former member does not find the trips of the group'
);

-- David, member of group B only.
set local request.jwt.claim.sub to '44444444-4444-4444-4444-444444444444';
set local request.jwt.claims to '{"sub":"44444444-4444-4444-4444-444444444444","role":"authenticated"}';

select throws_ok(
  $$ select public.join_trip('c1000000-0000-0000-0000-000000000001', 800) $$,
  'P0001', 'TRIP_NOT_FOUND',
  'a member of another group does not find the trip: its existence is not shown'
);

-- ---------------------------------------------------------------------------
-- Constraints that hold even for the server
-- ---------------------------------------------------------------------------
reset role;

select throws_ok(
  $$
    insert into trip (trp_group_id, trp_driver_id, trp_date, trp_price_cents, trp_seats, trp_departure_time, trp_return_time)
    values ('aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', '2026-12-22', 99, 3, '08:00', '18:00')
  $$,
  '23514', null,
  'no trip below 1 €, whoever writes it'
);

select throws_ok(
  $$
    insert into trip (trp_group_id, trp_driver_id, trp_date, trp_price_cents, trp_seats, trp_departure_time, trp_return_time)
    values ('aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', '2026-12-22', 3001, 3, '08:00', '18:00')
  $$,
  '23514', null,
  'no trip above 30 €, whoever writes it'
);

select throws_ok(
  $$
    insert into trip (trp_group_id, trp_driver_id, trp_date, trp_price_cents, trp_seats, trp_departure_time, trp_return_time)
    values ('aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', '2026-12-22', 800, 9, '08:00', '18:00')
  $$,
  '23514', null,
  'no trip with more than 8 passenger seats, whoever writes it'
);

select throws_ok(
  $$
    insert into trip (trp_group_id, trp_driver_id, trp_date, trp_price_cents, trp_seats, trp_departure_time, trp_return_time)
    values ('aaaaaaaa-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000001', '2026-12-22', 800, 3, '08:00', '18:00')
  $$,
  '23503', null,
  'the driver of a trip belongs to the group of the trip'
);

select throws_ok(
  $$
    insert into trip_member (tmb_trip_id, tmb_group_id, tmb_member_id)
    values ('c1000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000001')
  $$,
  '23503', null,
  'a passenger belongs to the group of the trip'
);

select throws_ok(
  $$
    insert into trip_member (tmb_trip_id, tmb_group_id, tmb_member_id)
    values ('c1000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002')
  $$,
  '23505', null,
  'a passenger holds one seat per trip, whoever writes it'
);

select ok(
  private.can_use('GROUP', 'aaaaaaaa-0000-0000-0000-000000000001', 'EMPLOYER_STATEMENT'),
  'every scope may use every feature until plans exist'
);

-- ---------------------------------------------------------------------------
-- Who may call what
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claim.sub to '11111111-1111-1111-1111-111111111111';
set local request.jwt.claims to '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select throws_ok(
  $$ select private.can_use('GROUP', 'aaaaaaaa-0000-0000-0000-000000000001', 'EMPLOYER_STATEMENT') $$,
  '42501', null,
  'the app cannot call the entitlement check'
);

reset role;
set local role anon;

select throws_ok(
  $$ select public.create_trip('aaaaaaaa-0000-0000-0000-000000000001', '2026-12-22', 800, 3, '08:00', '18:00') $$,
  '42501', null,
  'an anonymous client cannot offer a trip'
);

select throws_ok(
  $$ select public.join_trip('c1000000-0000-0000-0000-000000000001', 800) $$,
  '42501', null,
  'an anonymous client cannot join a trip'
);

select * from finish();
rollback;
