-- Validating a trip: who may, when, which people the driver counts aboard, the
-- shares booked, and what a correction reverses and adds.
begin;
create extension if not exists pgtap with schema extensions;

select plan(80);

-- A zone where it is between 6:00 and 18:00 whenever the tests run: midnight of
-- its today is always past there, and 23:30 never yet.
select set_config(
  'test.daytime_zone',
  case when extract(hour from now() at time zone 'UTC') between 6 and 17 then 'UTC' else 'Etc/GMT-12' end,
  true
);
select set_config('test.today', (now() at time zone current_setting('test.daytime_zone'))::date::text, true);

-- Fixtures, written as the table owner. Group A: everyone below, Erin since
-- 20 October only, Frank until 25 October, and nine more colleagues to fill a car.
-- Group B: Erin, Grace. Group D, in the daytime zone: Alice, Bob, Chloé, David.
insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'alice@exemple.fr'),
  ('22222222-2222-2222-2222-222222222222', 'bob@exemple.fr'),
  ('33333333-3333-3333-3333-333333333333', 'chloe@exemple.fr'),
  ('44444444-4444-4444-4444-444444444444', 'david@exemple.fr'),
  ('55555555-5555-5555-5555-555555555555', 'erin@exemple.fr'),
  ('66666666-6666-6666-6666-666666666666', 'frank@exemple.fr'),
  ('77777777-7777-7777-7777-777777777777', 'grace@exemple.fr'),
  ('88888888-8888-8888-8888-888888888888', 'henri@exemple.fr');
insert into auth.users (id, email)
  select ('99999999-0000-0000-0000-' || lpad(i::text, 12, '0'))::uuid, 'collegue' || i || '@exemple.fr'
    from generate_series(1, 9) as i;

insert into profile (prf_user_id, prf_first_name) values
  ('11111111-1111-1111-1111-111111111111', 'Alice'),
  ('22222222-2222-2222-2222-222222222222', 'Bob'),
  ('33333333-3333-3333-3333-333333333333', 'Chloé'),
  ('44444444-4444-4444-4444-444444444444', 'David'),
  ('55555555-5555-5555-5555-555555555555', 'Erin'),
  ('66666666-6666-6666-6666-666666666666', 'Frank'),
  ('77777777-7777-7777-7777-777777777777', 'Grace'),
  ('88888888-8888-8888-8888-888888888888', 'Henri');

insert into carpool_group (cpg_id, cpg_name, cpg_time_zone) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'Groupe A', 'Europe/Paris'),
  ('bbbbbbbb-0000-0000-0000-000000000001', 'Groupe B', 'Europe/Paris'),
  ('dddddddd-0000-0000-0000-000000000001', 'Groupe D', current_setting('test.daytime_zone'));

insert into member (mbr_id, mbr_group_id, mbr_user_id, mbr_role, mbr_joined_at, mbr_left_at) values
  ('a0000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'ADMIN', '2026-09-01', null),
  ('a0000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'MEMBER', '2026-09-01', null),
  ('a0000000-0000-0000-0000-000000000003', 'aaaaaaaa-0000-0000-0000-000000000001', '33333333-3333-3333-3333-333333333333', 'MEMBER', '2026-09-01', null),
  ('a0000000-0000-0000-0000-000000000004', 'aaaaaaaa-0000-0000-0000-000000000001', '44444444-4444-4444-4444-444444444444', 'MEMBER', '2026-09-01', null),
  ('a0000000-0000-0000-0000-000000000005', 'aaaaaaaa-0000-0000-0000-000000000001', '55555555-5555-5555-5555-555555555555', 'MEMBER', '2026-10-20', null),
  ('a0000000-0000-0000-0000-000000000006', 'aaaaaaaa-0000-0000-0000-000000000001', '66666666-6666-6666-6666-666666666666', 'MEMBER', '2026-09-01', '2026-10-25'),
  ('a0000000-0000-0000-0000-000000000007', 'aaaaaaaa-0000-0000-0000-000000000001', '77777777-7777-7777-7777-777777777777', 'MEMBER', '2026-09-01', null),
  ('a0000000-0000-0000-0000-000000000008', 'aaaaaaaa-0000-0000-0000-000000000001', '88888888-8888-8888-8888-888888888888', 'MEMBER', '2026-09-01', null),
  ('b0000000-0000-0000-0000-000000000005', 'bbbbbbbb-0000-0000-0000-000000000001', '55555555-5555-5555-5555-555555555555', 'ADMIN', '2026-09-01', null),
  ('b0000000-0000-0000-0000-000000000007', 'bbbbbbbb-0000-0000-0000-000000000001', '77777777-7777-7777-7777-777777777777', 'MEMBER', '2026-09-01', null),
  ('d0000000-0000-0000-0000-000000000001', 'dddddddd-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'ADMIN', '2026-09-01', null),
  ('d0000000-0000-0000-0000-000000000002', 'dddddddd-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'MEMBER', '2026-09-01', null),
  ('d0000000-0000-0000-0000-000000000003', 'dddddddd-0000-0000-0000-000000000001', '33333333-3333-3333-3333-333333333333', 'MEMBER', '2026-09-01', null),
  ('d0000000-0000-0000-0000-000000000004', 'dddddddd-0000-0000-0000-000000000001', '44444444-4444-4444-4444-444444444444', 'MEMBER', '2026-09-01', null);
insert into member (mbr_id, mbr_group_id, mbr_user_id, mbr_joined_at)
  select ('a0000000-0000-0000-0000-' || lpad((100 + i)::text, 12, '0'))::uuid,
      'aaaaaaaa-0000-0000-0000-000000000001',
      ('99999999-0000-0000-0000-' || lpad(i::text, 12, '0'))::uuid,
      '2026-09-01'
    from generate_series(1, 9) as i;

-- 5 October: Alice drives Bob and Chloé (trip 1), David drives nobody (trip 2) and,
-- in group B, Erin drives Grace. Alice drives as well on 3 November with Bob, a month
-- closed below (trip 4), in two days (trip 5), on 6 October, cancelled (trip 7), on
-- 7 and 8 October with nobody registered (trips 8 and 9), and on 9 October with
-- Frank, who left the group since (trip 10).
-- In group D, Alice has been driving Bob since midnight today, and David leaves
-- tonight with nobody aboard yet.
insert into trip (trp_id, trp_group_id, trp_driver_id, trp_date, trp_price_cents, trp_seats, trp_departure_time, trp_return_time, trp_cancelled_at) values
  ('f1000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', '2026-10-05', 800, 3, '08:00', '18:00', null),
  ('f1000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000004', '2026-10-05', 600, 3, '08:00', '18:00', null),
  ('f2000000-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000005', '2026-10-05', 600, 3, '08:00', '18:00', null),
  ('f1000000-0000-0000-0000-000000000004', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', '2026-11-03', 800, 3, '08:00', '18:00', null),
  ('f1000000-0000-0000-0000-000000000005', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', current_setting('test.today')::date + 2, 800, 3, '08:00', '18:00', null),
  ('f1000000-0000-0000-0000-000000000007', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', '2026-10-06', 800, 3, '08:00', '18:00', '2026-10-05 12:00+00'),
  ('f1000000-0000-0000-0000-000000000008', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', '2026-10-07', 800, 3, '08:00', '18:00', null),
  ('f1000000-0000-0000-0000-000000000009', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', '2026-10-08', 100, 3, '08:00', '18:00', null),
  ('f1000000-0000-0000-0000-000000000010', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', '2026-10-09', 800, 3, '08:00', '18:00', null),
  ('f4000000-0000-0000-0000-000000000001', 'dddddddd-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000001', current_setting('test.today')::date, 800, 3, '00:00', '23:30', null),
  ('f4000000-0000-0000-0000-000000000002', 'dddddddd-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000004', current_setting('test.today')::date, 800, 3, '23:00', '23:30', null);

insert into trip_member (tmb_trip_id, tmb_group_id, tmb_member_id, tmb_joined_at) values
  ('f1000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', '2026-10-01 08:00+00'),
  ('f1000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000003', '2026-10-02 08:00+00'),
  ('f2000000-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000007', '2026-10-01 08:00+00'),
  ('f1000000-0000-0000-0000-000000000004', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', '2026-11-01 08:00+00'),
  ('f1000000-0000-0000-0000-000000000010', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000006', '2026-10-01 08:00+00'),
  ('f4000000-0000-0000-0000-000000000001', 'dddddddd-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000002', '2026-10-01 08:00+00');

insert into month_closing (mcl_group_id, mcl_month) values
  ('aaaaaaaa-0000-0000-0000-000000000001', '2026-11-01');

-- The shares that hold: booked, and not reversed since.
create temporary view standing_share as
  select e.lge_origin_id as trip_id, p.prf_first_name::text as first_name,
      e.lge_amount_cents as amount_cents, e.lge_month as month
    from ledger_entry e
    join member m on m.mbr_id = e.lge_debtor_id
    left join profile p on p.prf_user_id = m.mbr_user_id
    where e.lge_kind = 'TRIP_SHARE'
      and not exists (select 1 from ledger_entry r where r.lge_reversed_id = e.lge_id);

-- What each person owes for a trip once every entry is added up, reversals
-- included; the driver, who is owed, comes out negative.
create temporary view net_debt as
  select moves.trip_id, p.prf_first_name::text as first_name, sum(moves.amount_cents)::integer as amount_cents
    from (
      select lge_origin_id as trip_id, lge_debtor_id as member_id, lge_amount_cents as amount_cents from ledger_entry
      union all
      select lge_origin_id, lge_creditor_id, -lge_amount_cents from ledger_entry
    ) moves
    join member m on m.mbr_id = moves.member_id
    left join profile p on p.prf_user_id = m.mbr_user_id
    group by moves.trip_id, p.prf_first_name;

-- The locks this transaction holds on October in group A: a 64-bit key shows as two
-- 32-bit halves. Same key as private.lock_month.
create temporary view held_october_lock as
  select l.mode::text as mode
    from pg_locks l
    where l.locktype = 'advisory'
      and l.pid = pg_backend_pid()
      and l.granted
      and l.objsubid = 1
      and ((l.classid::bigint << 32) | l.objid::bigint)
        = hashtextextended('aaaaaaaa-0000-0000-0000-000000000001/2026-10-01', 1);

-- ---------------------------------------------------------------------------
-- Computing the shares: the same cases as packages/domain/tests/trip/helper.test.ts
-- ---------------------------------------------------------------------------
select results_eq(
  $$
    select c.price_cents, c.participant_count,
        case when c.participant_count > 1 then private.passenger_share_cents(c.price_cents, c.participant_count - 1) end,
        c.price_cents - (c.participant_count - 1)
          * private.passenger_share_cents(c.price_cents, c.participant_count - 1)
      from (values
        (1, 800, 1), (2, 800, 2), (3, 800, 3), (4, 800, 4), (5, 800, 7),
        (6, 1000, 1), (7, 1000, 2), (8, 1000, 3), (9, 1000, 4), (10, 1000, 7),
        (11, 100, 7), (12, 100, 9), (13, 3000, 7), (14, 3000, 9)
      ) as c (position, price_cents, participant_count)
      order by c.position
  $$,
  $$
    values
      (800, 1, null::integer, 800), (800, 2, 400, 400), (800, 3, 267, 266), (800, 4, 200, 200), (800, 7, 115, 110),
      (1000, 1, null, 1000), (1000, 2, 500, 500), (1000, 3, 334, 332), (1000, 4, 250, 250), (1000, 7, 143, 142),
      (100, 7, 15, 10), (100, 9, 12, 4), (3000, 7, 429, 426), (3000, 9, 334, 328)
  $$,
  'the database splits a price like the app does'
);

-- ---------------------------------------------------------------------------
-- Signed out
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claim.sub to '';
set local request.jwt.claims to '{"role":"authenticated"}';

select throws_ok(
  $$ select public.validate_trip('f1000000-0000-0000-0000-000000000001', 800, null, '{a0000000-0000-0000-0000-000000000002,a0000000-0000-0000-0000-000000000003}', '{}', '{}') $$,
  'P0001', 'NOT_AUTHENTICATED',
  'a trip is not validated without an account'
);
select throws_ok(
  $$ select * from public.list_trip_candidates('f1000000-0000-0000-0000-000000000001') $$,
  'P0001', 'NOT_AUTHENTICATED',
  'the colleagues to add are not read without an account'
);

-- ---------------------------------------------------------------------------
-- Bob: passenger of Alice
-- ---------------------------------------------------------------------------
set local request.jwt.claim.sub to '22222222-2222-2222-2222-222222222222';
set local request.jwt.claims to '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';

select throws_ok(
  $$ select public.validate_trip('f1000000-0000-0000-0000-000000000001', 800, null, '{a0000000-0000-0000-0000-000000000002,a0000000-0000-0000-0000-000000000003}', '{}', '{}') $$,
  'P0001', 'NOT_DRIVER',
  'a passenger does not validate the trip'
);
select throws_ok(
  $$ select * from public.list_trip_candidates('f1000000-0000-0000-0000-000000000001') $$,
  'P0001', 'NOT_DRIVER',
  'a passenger does not read the colleagues to add'
);
select throws_ok(
  $$ select public.leave_trip('f4000000-0000-0000-0000-000000000001') $$,
  'P0001', 'TRIP_PAST',
  'a passenger no longer gives up their seat once the trip has left, even on its day'
);

-- ---------------------------------------------------------------------------
-- Chloé: member of group D, not aboard today
-- ---------------------------------------------------------------------------
set local request.jwt.claim.sub to '33333333-3333-3333-3333-333333333333';
set local request.jwt.claims to '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';

select throws_ok(
  $$ select public.join_trip('f4000000-0000-0000-0000-000000000001', 800) $$,
  'P0001', 'TRIP_PAST',
  'a member no longer takes a seat once the trip has left, even on its day'
);

-- ---------------------------------------------------------------------------
-- Frank: left group A
-- ---------------------------------------------------------------------------
set local request.jwt.claim.sub to '66666666-6666-6666-6666-666666666666';
set local request.jwt.claims to '{"sub":"66666666-6666-6666-6666-666666666666","role":"authenticated"}';

select throws_ok(
  $$ select public.validate_trip('f1000000-0000-0000-0000-000000000001', 800, null, '{}', '{}', '{}') $$,
  'P0001', 'TRIP_NOT_FOUND',
  'a former member learns nothing about the trip they would validate'
);
select throws_ok(
  $$ select * from public.list_trip_candidates('f1000000-0000-0000-0000-000000000001') $$,
  'P0001', 'TRIP_NOT_FOUND',
  'a former member learns nothing about the colleagues of the trip'
);

-- ---------------------------------------------------------------------------
-- Alice: what she may not validate
-- ---------------------------------------------------------------------------
set local request.jwt.claim.sub to '11111111-1111-1111-1111-111111111111';
set local request.jwt.claims to '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select throws_ok(
  $$ select public.validate_trip('f1000000-0000-0000-0000-000000000005', 800, null, '{}', '{}', '{}') $$,
  'P0001', 'TRIP_NOT_LEFT',
  'a trip is not validated before it leaves'
);
select throws_ok(
  $$ select public.validate_trip('f1000000-0000-0000-0000-000000000007', 800, null, '{}', '{}', '{}') $$,
  'P0001', 'TRIP_CANCELLED',
  'a cancelled trip is not validated'
);
select throws_ok(
  $$ select public.validate_trip('f1000000-0000-0000-0000-000000000004', 800, null, '{a0000000-0000-0000-0000-000000000002}', '{}', '{}') $$,
  'P0001', 'MONTH_CLOSED',
  'a trip of a closed month is no longer validated'
);
select throws_ok(
  $$ select public.cancel_trip('f1000000-0000-0000-0000-000000000004', '{a0000000-0000-0000-0000-000000000002}') $$,
  'P0001', 'MONTH_CLOSED',
  'a trip of a closed month is no longer cancelled'
);
select throws_ok(
  $$ select public.validate_trip('f1000000-0000-0000-0000-000000000001', 800, null, '{a0000000-0000-0000-0000-000000000002}', '{}', '{}') $$,
  'P0001', 'PASSENGERS_CHANGED',
  'a passenger the driver did not see is not left out silently'
);
select throws_ok(
  $$ select public.validate_trip('f1000000-0000-0000-0000-000000000001', 800, null, null, null, null) $$,
  'P0001', 'PASSENGERS_CHANGED',
  'missing lists are refused'
);
select throws_ok(
  $$ select public.validate_trip('f1000000-0000-0000-0000-000000000001', 800, null, '{a0000000-0000-0000-0000-000000000002,a0000000-0000-0000-0000-000000000003,null}', '{}', '{}') $$,
  'P0001', 'PASSENGERS_CHANGED',
  'a list holding a null is refused'
);
select throws_ok(
  $$ select public.validate_trip('f1000000-0000-0000-0000-000000000001', 800, null, '{a0000000-0000-0000-0000-000000000002,a0000000-0000-0000-0000-000000000003}', '{a0000000-0000-0000-0000-000000000002}', '{}') $$,
  'P0001', 'PASSENGERS_CHANGED',
  'nobody both rode and did not ride'
);
select throws_ok(
  $$ select public.validate_trip('f1000000-0000-0000-0000-000000000001', 800, null, '{a0000000-0000-0000-0000-000000000002,a0000000-0000-0000-0000-000000000003,a0000000-0000-0000-0000-000000000008}', '{}', '{}') $$,
  'P0001', 'PASSENGERS_CHANGED',
  'a passenger who got out before the departure is not taken for one who rode'
);
select throws_ok(
  $$ select public.validate_trip('f1000000-0000-0000-0000-000000000001', 800, null, '{a0000000-0000-0000-0000-000000000002,a0000000-0000-0000-0000-000000000003}', '{}', '{a0000000-0000-0000-0000-000000000002}') $$,
  'P0001', 'PASSENGERS_CHANGED',
  'a colleague who registered since is not added a second time'
);
select throws_ok(
  $$ select public.validate_trip('f1000000-0000-0000-0000-000000000001', 700, null, '{a0000000-0000-0000-0000-000000000002,a0000000-0000-0000-0000-000000000003}', '{}', '{}') $$,
  'P0001', 'PRICE_CHANGED',
  'a driver validates the price they saw'
);
select throws_ok(
  $$ select public.validate_trip('f1000000-0000-0000-0000-000000000001', 800, now(), '{a0000000-0000-0000-0000-000000000002,a0000000-0000-0000-0000-000000000003}', '{}', '{}') $$,
  'P0001', 'VALIDATION_CHANGED',
  'a validation that does not exist is not corrected'
);
select throws_ok(
  $$ select public.validate_trip('f1000000-0000-0000-0000-000000000001', 800, null, '{a0000000-0000-0000-0000-000000000002,a0000000-0000-0000-0000-000000000003}', '{}', '{a0000000-0000-0000-0000-000000000005}') $$,
  'P0001', 'PASSENGER_NOT_ADDABLE',
  'a colleague who joined the group after the trip is not added'
);
select throws_ok(
  $$ select public.validate_trip('f1000000-0000-0000-0000-000000000001', 800, null, '{a0000000-0000-0000-0000-000000000002,a0000000-0000-0000-0000-000000000003}', '{}', '{a0000000-0000-0000-0000-000000000006}') $$,
  'P0001', 'PASSENGER_NOT_ADDABLE',
  'a colleague who left the group is not added'
);
select throws_ok(
  $$ select public.validate_trip('f1000000-0000-0000-0000-000000000001', 800, null, '{a0000000-0000-0000-0000-000000000002,a0000000-0000-0000-0000-000000000003}', '{}', '{b0000000-0000-0000-0000-000000000007}') $$,
  'P0001', 'PASSENGER_NOT_ADDABLE',
  'a member of another group is not added'
);
select throws_ok(
  $$ select public.validate_trip('f1000000-0000-0000-0000-000000000001', 800, null, '{a0000000-0000-0000-0000-000000000002,a0000000-0000-0000-0000-000000000003}', '{}', '{a0000000-0000-0000-0000-000000000001}') $$,
  'P0001', 'PASSENGER_NOT_ADDABLE',
  'the driver is not a passenger of their own trip'
);
select throws_ok(
  $$ select public.validate_trip('f1000000-0000-0000-0000-000000000001', 800, null, '{a0000000-0000-0000-0000-000000000002,a0000000-0000-0000-0000-000000000003}', '{}', '{null}') $$,
  'P0001', 'PASSENGER_NOT_ADDABLE',
  'a null is not a colleague to add'
);
select throws_ok(
  $$ select public.validate_trip('f1000000-0000-0000-0000-000000000001', 800, null, '{a0000000-0000-0000-0000-000000000002,a0000000-0000-0000-0000-000000000003}', '{}', '{a0000000-0000-0000-0000-000000000004}') $$,
  'P0001', 'PASSENGER_BUSY',
  'a colleague who drives that day is not added'
);
select throws_ok(
  $$ select public.validate_trip('f1000000-0000-0000-0000-000000000001', 800, null, '{a0000000-0000-0000-0000-000000000002,a0000000-0000-0000-0000-000000000003}', '{}', '{a0000000-0000-0000-0000-000000000007}') $$,
  'P0001', 'PASSENGER_BUSY',
  'a colleague who rides that day in another group is not added'
);
select throws_ok(
  $$
    select public.validate_trip(
      'f1000000-0000-0000-0000-000000000009', 100, null, '{}', '{}',
      array(select ('a0000000-0000-0000-0000-' || lpad((100 + i)::text, 12, '0'))::uuid from generate_series(1, 9) as i)
    )
  $$,
  'P0001', 'TOO_MANY_PARTICIPANTS',
  'a car does not carry nine passengers'
);
select throws_ok(
  $$
    select public.validate_trip(
      'f1000000-0000-0000-0000-000000000001', 800, null,
      '{a0000000-0000-0000-0000-000000000002,a0000000-0000-0000-0000-000000000003}', '{}',
      array(select ('a0000000-0000-0000-0000-' || lpad((100 + i)::text, 12, '0'))::uuid from generate_series(1, 7) as i)
    )
  $$,
  'P0001', 'TOO_MANY_PARTICIPANTS',
  'the registered passengers count among the eight a car carries'
);
select throws_ok(
  $$ select * from public.list_trip_candidates('f1000000-0000-0000-0000-000000000005') $$,
  'P0001', 'TRIP_NOT_LEFT',
  'the driver does not read who rides elsewhere before the trip leaves'
);
-- The nine colleagues without a first name are left out.
select results_eq(
  $$
    select member_id, first_name, is_available
      from public.list_trip_candidates('f1000000-0000-0000-0000-000000000001')
      where first_name is not null
  $$,
  $$
    values
      ('a0000000-0000-0000-0000-000000000004'::uuid, 'David'::text, false),
      ('a0000000-0000-0000-0000-000000000007', 'Grace', false),
      ('a0000000-0000-0000-0000-000000000008', 'Henri', true)
  $$,
  'the driver reads the colleagues to add, and which ones another car already counts'
);

reset role;
select is_empty(
  $$ select 1 from ledger_entry $$,
  'a refused validation books nothing'
);

-- ---------------------------------------------------------------------------
-- Alice validates the trip of 5 October, then corrects it
-- ---------------------------------------------------------------------------
set local role authenticated;

select lives_ok(
  $$ select public.validate_trip('f1000000-0000-0000-0000-000000000001', 800, null, '{a0000000-0000-0000-0000-000000000002,a0000000-0000-0000-0000-000000000003}', '{}', '{}') $$,
  'the driver validates the trip once it has left'
);
select results_eq(
  $$
    select validated_at is not null, passenger_share_cents, driver_share_cents,
        jsonb_array_length(passengers), jsonb_array_length(absentees), departs_at
      from public.list_my_trips('2026-10-05', '2026-10-05')
      where trip_id = 'f1000000-0000-0000-0000-000000000001'
  $$,
  $$ values (true, 267, 266, 2, 0, '2026-10-05 08:00 Europe/Paris'::timestamptz) $$,
  'the driver reads the booked shares, theirs bearing the rounding'
);
select throws_ok(
  $$ select public.validate_trip('f1000000-0000-0000-0000-000000000001', 800, null, '{a0000000-0000-0000-0000-000000000002}', '{a0000000-0000-0000-0000-000000000003}', '{}') $$,
  'P0001', 'VALIDATION_CHANGED',
  'a second phone does not overwrite a validation it has not read'
);

reset role;
select results_eq(
  $$
    select first_name, amount_cents, month from standing_share
      where trip_id = 'f1000000-0000-0000-0000-000000000001' order by first_name
  $$,
  $$ values ('Bob'::text, 267, '2026-10-01'::date), ('Chloé', 267, '2026-10-01') $$,
  'each passenger owes their share, in the month of the trip'
);
select results_eq(
  $$ select mode from held_october_lock $$,
  $$ values ('ShareLock'::text) $$,
  'a validation holds its month open, without keeping other drivers waiting'
);

set local role authenticated;
set local request.jwt.claim.sub to '22222222-2222-2222-2222-222222222222';
set local request.jwt.claims to '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';

select results_eq(
  $$
    select passenger_share_cents, driver_share_cents
      from public.list_my_trips('2026-10-05', '2026-10-05')
      where trip_id = 'f1000000-0000-0000-0000-000000000001'
  $$,
  $$ values (267, 266) $$,
  'a passenger reads the same shares as the driver'
);

set local request.jwt.claim.sub to '11111111-1111-1111-1111-111111111111';
set local request.jwt.claims to '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select lives_ok(
  $$
    select public.validate_trip(
      'f1000000-0000-0000-0000-000000000001', 800,
      (select trp_validated_at from trip where trp_id = 'f1000000-0000-0000-0000-000000000001'),
      '{a0000000-0000-0000-0000-000000000002,a0000000-0000-0000-0000-000000000003}', '{}', '{}'
    )
  $$,
  'the driver validates the same people again'
);

reset role;
select is(
  (select count(*) from ledger_entry),
  2::bigint,
  'validating the same people again books nothing more'
);

set local role authenticated;
select lives_ok(
  $$
    select public.validate_trip(
      'f1000000-0000-0000-0000-000000000001', 800,
      (select trp_validated_at from trip where trp_id = 'f1000000-0000-0000-0000-000000000001'),
      '{a0000000-0000-0000-0000-000000000002}', '{a0000000-0000-0000-0000-000000000003}', '{}'
    )
  $$,
  'the driver marks a registered passenger absent'
);
select results_eq(
  $$
    select passengers -> 0 ->> 'first_name', jsonb_array_length(passengers),
        absentees -> 0 ->> 'first_name', jsonb_array_length(absentees),
        passenger_share_cents, driver_share_cents
      from public.list_my_trips('2026-10-05', '2026-10-05')
      where trip_id = 'f1000000-0000-0000-0000-000000000001'
  $$,
  $$ values ('Bob'::text, 1, 'Chloé'::text, 1, 400, 400) $$,
  'the absent passenger is told apart, and the share of the others goes up'
);
select results_eq(
  $$
    select first_name, is_available
      from public.list_trip_candidates('f1000000-0000-0000-0000-000000000001')
      where first_name is not null
  $$,
  $$ values ('Chloé'::text, true), ('David', false), ('Grace', false), ('Henri', true) $$,
  'the absent passenger comes back among the people to count aboard'
);

reset role;
select results_eq(
  $$ select lge_kind::text, count(*)::integer from ledger_entry group by lge_kind order by lge_kind::text $$,
  $$ values ('REVERSAL'::text, 2), ('TRIP_SHARE', 3) $$,
  'a correction reverses the entries that no longer hold and erases none'
);
select results_eq(
  $$
    select first_name, amount_cents from net_debt
      where trip_id = 'f1000000-0000-0000-0000-000000000001' order by first_name
  $$,
  $$ values ('Alice'::text, -400), ('Bob', 400), ('Chloé', 0) $$,
  'the absent passenger owes nothing once the entries are added up'
);

set local role authenticated;
select lives_ok(
  $$
    select public.validate_trip(
      'f1000000-0000-0000-0000-000000000001', 800,
      (select trp_validated_at from trip where trp_id = 'f1000000-0000-0000-0000-000000000001'),
      '{a0000000-0000-0000-0000-000000000002}', '{a0000000-0000-0000-0000-000000000003}',
      '{a0000000-0000-0000-0000-000000000008}'
    )
  $$,
  'the driver adds a colleague who had not registered'
);

reset role;
select results_eq(
  $$
    select first_name, amount_cents from standing_share
      where trip_id = 'f1000000-0000-0000-0000-000000000001' order by first_name
  $$,
  $$ values ('Bob'::text, 267), ('Henri', 267) $$,
  'the colleague added pays their share like the others'
);

-- ---------------------------------------------------------------------------
-- David counts Chloé aboard, whom Alice marked absent, then takes her out
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claim.sub to '44444444-4444-4444-4444-444444444444';
set local request.jwt.claims to '{"sub":"44444444-4444-4444-4444-444444444444","role":"authenticated"}';

select lives_ok(
  $$ select public.validate_trip('f1000000-0000-0000-0000-000000000002', 600, null, '{}', '{}', '{a0000000-0000-0000-0000-000000000003}') $$,
  'a passenger marked absent by one driver may be added by another'
);

set local request.jwt.claim.sub to '11111111-1111-1111-1111-111111111111';
set local request.jwt.claims to '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select throws_ok(
  $$
    select public.validate_trip(
      'f1000000-0000-0000-0000-000000000001', 800,
      (select trp_validated_at from trip where trp_id = 'f1000000-0000-0000-0000-000000000001'),
      '{a0000000-0000-0000-0000-000000000002,a0000000-0000-0000-0000-000000000003,a0000000-0000-0000-0000-000000000008}', '{}', '{}'
    )
  $$,
  'P0001', 'PASSENGER_BUSY',
  'an absent passenger does not come back aboard while another car counts them'
);

set local request.jwt.claim.sub to '44444444-4444-4444-4444-444444444444';
set local request.jwt.claims to '{"sub":"44444444-4444-4444-4444-444444444444","role":"authenticated"}';

select lives_ok(
  $$
    select public.validate_trip(
      'f1000000-0000-0000-0000-000000000002', 600,
      (select trp_validated_at from trip where trp_id = 'f1000000-0000-0000-0000-000000000002'),
      '{}', '{a0000000-0000-0000-0000-000000000003}', '{}'
    )
  $$,
  'a driver takes out a colleague they had added'
);

reset role;
select is_empty(
  $$ select 1 from trip_member where tmb_trip_id = 'f1000000-0000-0000-0000-000000000002' $$,
  'a colleague taken out leaves the trip: they were never registered'
);
select results_eq(
  $$
    select first_name, amount_cents from net_debt
      where trip_id = 'f1000000-0000-0000-0000-000000000002' order by first_name
  $$,
  $$ values ('Chloé'::text, 0), ('David', 0) $$,
  'a colleague taken out owes nothing'
);

-- ---------------------------------------------------------------------------
-- Alice corrects again, until nobody rode
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claim.sub to '11111111-1111-1111-1111-111111111111';
set local request.jwt.claims to '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select lives_ok(
  $$
    select public.validate_trip(
      'f1000000-0000-0000-0000-000000000001', 800,
      (select trp_validated_at from trip where trp_id = 'f1000000-0000-0000-0000-000000000001'),
      '{a0000000-0000-0000-0000-000000000002,a0000000-0000-0000-0000-000000000003}',
      '{a0000000-0000-0000-0000-000000000008}', '{}'
    )
  $$,
  'an absent passenger comes back aboard once no other car counts them'
);

reset role;
select results_eq(
  $$
    select tmb_member_id, tmb_is_absent, tmb_is_added from trip_member
      where tmb_trip_id = 'f1000000-0000-0000-0000-000000000001' order by tmb_member_id
  $$,
  $$
    values
      ('a0000000-0000-0000-0000-000000000002'::uuid, false, false),
      ('a0000000-0000-0000-0000-000000000003', false, false)
  $$,
  'the trip carries its registered passengers again, and them only'
);
select results_eq(
  $$
    select first_name, amount_cents from net_debt
      where trip_id = 'f1000000-0000-0000-0000-000000000001' order by first_name
  $$,
  $$ values ('Alice'::text, -534), ('Bob', 267), ('Chloé', 267), ('Henri', 0) $$,
  'after four corrections, the ledger says what the last one said'
);

set local role authenticated;
select lives_ok(
  $$
    select public.validate_trip(
      'f1000000-0000-0000-0000-000000000001', 800,
      (select trp_validated_at from trip where trp_id = 'f1000000-0000-0000-0000-000000000001'),
      '{}', '{a0000000-0000-0000-0000-000000000002,a0000000-0000-0000-0000-000000000003}', '{}'
    )
  $$,
  'the driver may say that nobody rode with them'
);
select results_eq(
  $$
    select passenger_share_cents, driver_share_cents
      from public.list_my_trips('2026-10-05', '2026-10-05')
      where trip_id = 'f1000000-0000-0000-0000-000000000001'
  $$,
  $$ values (null::integer, 800) $$,
  'a driver who rode alone pays the whole price'
);
select throws_ok(
  $$ select public.cancel_trip('f1000000-0000-0000-0000-000000000001', '{a0000000-0000-0000-0000-000000000002,a0000000-0000-0000-0000-000000000003}') $$,
  'P0001', 'TRIP_VALIDATED',
  'a validated trip is not cancelled'
);

-- ---------------------------------------------------------------------------
-- Alice validates her other trips
-- ---------------------------------------------------------------------------
select lives_ok(
  $$ select public.validate_trip('f1000000-0000-0000-0000-000000000008', 800, null, '{}', '{}', '{}') $$,
  'a trip without a passenger is validated'
);
select lives_ok(
  $$ select public.validate_trip('f4000000-0000-0000-0000-000000000001', 800, null, '{}', '{d0000000-0000-0000-0000-000000000002}', '{d0000000-0000-0000-0000-000000000003}') $$,
  'a trip is validated on its day, before its return'
);
select lives_ok(
  $$
    select public.validate_trip(
      'f1000000-0000-0000-0000-000000000009', 100, null, '{}', '{}',
      array(select ('a0000000-0000-0000-0000-' || lpad((100 + i)::text, 12, '0'))::uuid from generate_series(1, 8) as i)
    )
  $$,
  'the driver may add more colleagues than the seats offered, up to eight'
);
select results_eq(
  $$
    select trip_id, passenger_share_cents, driver_share_cents
      from public.list_my_trips('2026-10-07', '2026-10-08') order by trip_date
  $$,
  $$
    values
      ('f1000000-0000-0000-0000-000000000008'::uuid, null::integer, 800),
      ('f1000000-0000-0000-0000-000000000009', 12, 4)
  $$,
  'the whole price is shared, whether the car was empty or full'
);
select lives_ok(
  $$ select public.validate_trip('f1000000-0000-0000-0000-000000000010', 800, null, '{a0000000-0000-0000-0000-000000000006}', '{}', '{}') $$,
  'a passenger who left the group since their trip still counts aboard'
);

reset role;
select results_eq(
  $$
    select first_name, amount_cents from standing_share
      where trip_id = 'f1000000-0000-0000-0000-000000000010'
  $$,
  $$ values ('Frank'::text, 400) $$,
  'a former member owes the trips they rode in'
);

-- ---------------------------------------------------------------------------
-- The day of those Alice marked absent or added this morning
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claim.sub to '22222222-2222-2222-2222-222222222222';
set local request.jwt.claims to '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';

select lives_ok(
  $$ select public.join_trip('f4000000-0000-0000-0000-000000000002', 800) $$,
  'a passenger marked absent may take a seat in another car that day'
);

set local request.jwt.claim.sub to '33333333-3333-3333-3333-333333333333';
set local request.jwt.claims to '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';

select throws_ok(
  $$ select public.join_trip('f4000000-0000-0000-0000-000000000002', 800) $$,
  'P0001', 'ALREADY_RIDING',
  'a colleague added by a driver rides with them that day'
);

-- ---------------------------------------------------------------------------
-- Erin: the trip of group B did not take place
-- ---------------------------------------------------------------------------
set local request.jwt.claim.sub to '55555555-5555-5555-5555-555555555555';
set local request.jwt.claims to '{"sub":"55555555-5555-5555-5555-555555555555","role":"authenticated"}';

select lives_ok(
  $$ select public.cancel_trip('f2000000-0000-0000-0000-000000000001', '{b0000000-0000-0000-0000-000000000007}') $$,
  'a driver says after the departure that the trip did not take place'
);

reset role;
select results_eq(
  $$
    select t.trp_cancelled_at is not null,
        exists (select 1 from ledger_entry e where e.lge_origin_id = t.trp_id)
      from trip t
      where t.trp_id = 'f2000000-0000-0000-0000-000000000001'
  $$,
  $$ values (true, false) $$,
  'its registered passengers owe nothing for it'
);

-- ---------------------------------------------------------------------------
-- Once the month is closed
-- ---------------------------------------------------------------------------
insert into month_closing (mcl_group_id, mcl_month) values
  ('aaaaaaaa-0000-0000-0000-000000000001', '2026-10-01');
select results_eq(
  $$ select mode from held_october_lock order by mode $$,
  $$ values ('ExclusiveLock'::text), ('ShareLock') $$,
  'closing a month waits for the validations under way, and holds the next ones back'
);

set local role authenticated;
set local request.jwt.claim.sub to '11111111-1111-1111-1111-111111111111';
set local request.jwt.claims to '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select throws_ok(
  $$
    select public.validate_trip(
      'f1000000-0000-0000-0000-000000000001', 800,
      (select trp_validated_at from trip where trp_id = 'f1000000-0000-0000-0000-000000000001'),
      '{a0000000-0000-0000-0000-000000000002,a0000000-0000-0000-0000-000000000003}', '{}', '{}'
    )
  $$,
  'P0001', 'MONTH_CLOSED',
  'a validation is no longer corrected once its month is closed'
);

-- ---------------------------------------------------------------------------
-- What the app never calls
-- ---------------------------------------------------------------------------
select throws_ok(
  $$ select private.passenger_share_cents(800, 2) $$,
  '42501', null,
  'the computation of the shares is not open to the app'
);
select throws_ok(
  $$ select * from private.list_addable_members('f1000000-0000-0000-0000-000000000001') $$,
  '42501', null,
  'the members to add are read through the driver checks only'
);

reset role;
set local role anon;
select throws_ok(
  $$ select public.validate_trip('f1000000-0000-0000-0000-000000000001', 800, null, '{}', '{}', '{}') $$,
  '42501', null,
  'an anonymous client does not call validate_trip'
);
select throws_ok(
  $$ select * from public.list_trip_candidates('f1000000-0000-0000-0000-000000000001') $$,
  '42501', null,
  'an anonymous client does not call list_trip_candidates'
);

-- ---------------------------------------------------------------------------
-- Whoever writes them
-- ---------------------------------------------------------------------------
reset role;
select throws_ok(
  $$ update trip set trp_validated_at = now() where trp_id = 'f1000000-0000-0000-0000-000000000007' $$,
  '23514', null,
  'a trip is never both cancelled and validated'
);
select throws_ok(
  $$
    update trip_member set tmb_is_absent = true, tmb_is_added = true
      where tmb_trip_id = 'f1000000-0000-0000-0000-000000000004'
  $$,
  '23514', null,
  'a passenger is never both absent and added'
);

-- ---------------------------------------------------------------------------
-- A transaction that started before the departure and waited for the validation
-- ---------------------------------------------------------------------------
-- It still sees the trip as not left: trip 5, two days ahead, stands for it.
update trip set trp_validated_at = now() where trp_id = 'f1000000-0000-0000-0000-000000000005';

set local role authenticated;
set local request.jwt.claim.sub to '11111111-1111-1111-1111-111111111111';
set local request.jwt.claims to '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select throws_ok(
  $$ select public.update_trip('f1000000-0000-0000-0000-000000000005', 800, 3, '08:30', '18:00') $$,
  'P0001', 'TRIP_PAST',
  'a validated trip is not changed'
);

set local request.jwt.claim.sub to '22222222-2222-2222-2222-222222222222';
set local request.jwt.claims to '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';

select throws_ok(
  $$ select public.join_trip('f1000000-0000-0000-0000-000000000005', 800) $$,
  'P0001', 'TRIP_PAST',
  'nobody gets in a validated trip'
);
select throws_ok(
  $$ select public.leave_trip('f1000000-0000-0000-0000-000000000005') $$,
  'P0001', 'TRIP_PAST',
  'nobody gets out of a validated trip'
);

select * from finish();
rollback;
