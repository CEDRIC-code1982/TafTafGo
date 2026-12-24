-- The trips behind the balance of a member for one month: which ones are listed, what
-- they add up to, and who may read them.
begin;
create extension if not exists pgtap with schema extensions;

select plan(24);

-- A late validation is booked in the month the tests run.
select set_config('test.current_month', date_trunc('month', now() at time zone 'Europe/Paris')::date::text, true);
select set_config('test.last_day', (current_setting('test.current_month')::date - 1)::text, true);
select set_config('test.previous_month', date_trunc('month', current_setting('test.last_day')::timestamp)::date::text, true);

-- Fixtures, written as the table owner. Group A: Alice, Bob, Chloé, David, who left at
-- the end of November, and Erin, who left on 15 November and came back on the 20th.
-- Group B: Alice and Frank.
insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'alice@exemple.fr'),
  ('22222222-2222-2222-2222-222222222222', 'bob@exemple.fr'),
  ('33333333-3333-3333-3333-333333333333', 'chloe@exemple.fr'),
  ('44444444-4444-4444-4444-444444444444', 'david@exemple.fr'),
  ('55555555-5555-5555-5555-555555555555', 'erin@exemple.fr'),
  ('66666666-6666-6666-6666-666666666666', 'frank@exemple.fr');

insert into profile (prf_user_id, prf_first_name) values
  ('11111111-1111-1111-1111-111111111111', 'Alice'),
  ('22222222-2222-2222-2222-222222222222', 'Bob'),
  ('33333333-3333-3333-3333-333333333333', 'Chloé'),
  ('44444444-4444-4444-4444-444444444444', 'David'),
  ('55555555-5555-5555-5555-555555555555', 'Erin'),
  ('66666666-6666-6666-6666-666666666666', 'Frank');

insert into carpool_group (cpg_id, cpg_name, cpg_time_zone, cpg_created_at) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'Groupe A', 'Europe/Paris', '2025-09-01 08:00+00'),
  ('bbbbbbbb-0000-0000-0000-000000000001', 'Groupe B', 'Europe/Paris', '2025-09-01 08:00+00');

insert into member (mbr_id, mbr_group_id, mbr_user_id, mbr_role, mbr_joined_at, mbr_left_at) values
  ('a0000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'ADMIN', '2025-09-01', null),
  ('a0000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'MEMBER', '2025-09-01', null),
  ('a0000000-0000-0000-0000-000000000003', 'aaaaaaaa-0000-0000-0000-000000000001', '33333333-3333-3333-3333-333333333333', 'MEMBER', '2025-09-01', null),
  ('a0000000-0000-0000-0000-000000000004', 'aaaaaaaa-0000-0000-0000-000000000001', '44444444-4444-4444-4444-444444444444', 'MEMBER', '2025-09-01', '2025-11-30'),
  ('a0000000-0000-0000-0000-000000000005', 'aaaaaaaa-0000-0000-0000-000000000001', '55555555-5555-5555-5555-555555555555', 'MEMBER', '2025-09-01', '2025-11-15'),
  ('a0000000-0000-0000-0000-000000000006', 'aaaaaaaa-0000-0000-0000-000000000001', '55555555-5555-5555-5555-555555555555', 'MEMBER', '2025-11-20', null),
  ('b0000000-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'MEMBER', '2025-09-01', null),
  ('b0000000-0000-0000-0000-000000000006', 'bbbbbbbb-0000-0000-0000-000000000001', '66666666-6666-6666-6666-666666666666', 'ADMIN', '2025-09-01', null);

-- November, group A: Alice drives Bob and Chloé (trip 1), Bob drives Alice and Chloé
-- while David is absent (trip 2), Chloé drives Alice and Erin (trip 3) and Bob alone
-- (trip 4), Erin drives Bob during her first stay (trip 5). Group B: Frank drives Alice
-- (trip 6). Last month, group A: Alice drives Chloé, validated too late (trip 7).
insert into trip (trp_id, trp_group_id, trp_driver_id, trp_date, trp_price_cents, trp_seats, trp_departure_time, trp_return_time) values
  ('f1000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', '2025-11-03', 900, 4, '08:00', '18:00'),
  ('f1000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', '2025-11-12', 800, 4, '08:00', '18:00'),
  ('f1000000-0000-0000-0000-000000000003', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000003', '2025-11-25', 800, 4, '08:00', '18:00'),
  ('f1000000-0000-0000-0000-000000000004', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000003', '2025-11-27', 800, 4, '08:00', '18:00'),
  ('f1000000-0000-0000-0000-000000000005', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000005', '2025-11-10', 1000, 4, '08:00', '18:00'),
  ('f1000000-0000-0000-0000-000000000006', 'bbbbbbbb-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000006', '2025-11-05', 1000, 4, '08:00', '18:00'),
  ('f1000000-0000-0000-0000-000000000007', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', current_setting('test.last_day')::date, 800, 4, '08:00', '18:00');

insert into trip_member (tmb_trip_id, tmb_group_id, tmb_member_id, tmb_is_absent) values
  ('f1000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', false),
  ('f1000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000003', false),
  ('f1000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000004', true);

-- Trip 3 was first validated with Alice alone, then corrected.
insert into ledger_entry (lge_id, lge_group_id, lge_debtor_id, lge_creditor_id, lge_amount_cents, lge_kind, lge_origin_id, lge_reversed_id, lge_month) values
  ('e0000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000003', 400, 'TRIP_SHARE', 'f1000000-0000-0000-0000-000000000003', null, '2025-11-01');
insert into ledger_entry (lge_group_id, lge_debtor_id, lge_creditor_id, lge_amount_cents, lge_kind, lge_origin_id, lge_reversed_id, lge_month) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000001', 400, 'REVERSAL', 'f1000000-0000-0000-0000-000000000003', 'e0000000-0000-0000-0000-000000000001', '2025-11-01'),
  ('aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000003', 267, 'TRIP_SHARE', 'f1000000-0000-0000-0000-000000000003', null, '2025-11-01'),
  ('aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000006', 'a0000000-0000-0000-0000-000000000003', 267, 'TRIP_SHARE', 'f1000000-0000-0000-0000-000000000003', null, '2025-11-01'),
  ('aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001', 300, 'TRIP_SHARE', 'f1000000-0000-0000-0000-000000000001', null, '2025-11-01'),
  ('aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000001', 300, 'TRIP_SHARE', 'f1000000-0000-0000-0000-000000000001', null, '2025-11-01'),
  ('aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', 267, 'TRIP_SHARE', 'f1000000-0000-0000-0000-000000000002', null, '2025-11-01'),
  ('aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000002', 267, 'TRIP_SHARE', 'f1000000-0000-0000-0000-000000000002', null, '2025-11-01'),
  ('aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000003', 400, 'TRIP_SHARE', 'f1000000-0000-0000-0000-000000000004', null, '2025-11-01'),
  ('aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000005', 500, 'TRIP_SHARE', 'f1000000-0000-0000-0000-000000000005', null, '2025-11-01'),
  ('bbbbbbbb-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000006', 500, 'TRIP_SHARE', 'f1000000-0000-0000-0000-000000000006', null, '2025-11-01'),
  -- The payment of an earlier month: not a trip.
  ('aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', 120, 'PAYMENT', gen_random_uuid(), null, '2025-11-01');

insert into month_closing (mcl_group_id, mcl_month) values
  ('aaaaaaaa-0000-0000-0000-000000000001', current_setting('test.previous_month')::date);

insert into ledger_entry (lge_group_id, lge_debtor_id, lge_creditor_id, lge_amount_cents, lge_kind, lge_origin_id, lge_month, lge_concerned_month, lge_reason) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000001', 400, 'ADJUSTMENT', 'f1000000-0000-0000-0000-000000000007', current_setting('test.current_month')::date, current_setting('test.previous_month')::date, 'LATE_VALIDATION');

-- ---------------------------------------------------------------------------
-- Who may read
-- ---------------------------------------------------------------------------
set local role authenticated;

select throws_ok(
  $$ select * from public.get_my_month_trips('aaaaaaaa-0000-0000-0000-000000000001', '2025-11-01') $$,
  'P0001', 'NOT_AUTHENTICATED',
  'a session without a user reads nothing'
);

set local request.jwt.claim.sub to '66666666-6666-6666-6666-666666666666';
set local request.jwt.claims to '{"sub":"66666666-6666-6666-6666-666666666666","role":"authenticated"}';

select throws_ok(
  $$ select * from public.get_my_month_trips('aaaaaaaa-0000-0000-0000-000000000001', '2025-11-01') $$,
  'P0001', 'NOT_MEMBER',
  'a user of another group reads nothing'
);

set local request.jwt.claim.sub to '44444444-4444-4444-4444-444444444444';
set local request.jwt.claims to '{"sub":"44444444-4444-4444-4444-444444444444","role":"authenticated"}';

select throws_ok(
  $$ select * from public.get_my_month_trips('aaaaaaaa-0000-0000-0000-000000000001', '2025-11-01') $$,
  'P0001', 'NOT_MEMBER',
  'a former member reads nothing'
);

-- ---------------------------------------------------------------------------
-- A month as a passenger and as a driver
-- ---------------------------------------------------------------------------
set local request.jwt.claim.sub to '11111111-1111-1111-1111-111111111111';
set local request.jwt.claims to '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select results_eq(
  $$
    select net_cents, passenger_cents, passenger_trip_count, driver_cents, driver_trip_count
      from public.get_my_month_trips('aaaaaaaa-0000-0000-0000-000000000001', '2025-11-01')
  $$,
  $$ values (66, 534, 2, 600, 1) $$,
  'Alice owes two shares and receives those of her two passengers'
);

select results_eq(
  $$
    select net_cents, passenger_trip_count + driver_trip_count
      from public.get_my_month_trips('aaaaaaaa-0000-0000-0000-000000000001', '2025-11-01')
  $$,
  $$
    select net_cents, trip_count
      from public.list_my_open_months()
      where group_id = 'aaaaaaaa-0000-0000-0000-000000000001' and month = '2025-11-01'
  $$,
  'the detail adds up to the balance of the month, over as many trips'
);

select results_eq(
  $$
    select sum((t ->> 'net_cents')::integer)::integer
      from public.get_my_month_trips('aaaaaaaa-0000-0000-0000-000000000001', '2025-11-01') m
      cross join lateral jsonb_array_elements(m.trips) t
  $$,
  $$ values (66) $$,
  'the trips add up to the net cents'
);

select results_eq(
  $$
    select t ->> 'trip_id'
      from public.get_my_month_trips('aaaaaaaa-0000-0000-0000-000000000001', '2025-11-01') m
      cross join lateral jsonb_array_elements(m.trips) with ordinality as listed (t, rank)
      order by rank
  $$,
  $$
    values
      ('f1000000-0000-0000-0000-000000000003'),
      ('f1000000-0000-0000-0000-000000000002'),
      ('f1000000-0000-0000-0000-000000000001')
  $$,
  'only the trips of Alice in this group are listed, newest first'
);

select results_eq(
  $$
    select m.trips -> 2
      from public.get_my_month_trips('aaaaaaaa-0000-0000-0000-000000000001', '2025-11-01') m
  $$,
  $$
    values (
      '{
        "trip_id": "f1000000-0000-0000-0000-000000000001",
        "date": "2025-11-03",
        "is_driver": true,
        "driver_first_name": "Alice",
        "passenger_first_names": ["Bob", "Chloé"],
        "price_cents": 900,
        "participant_count": 3,
        "net_cents": 600,
        "concerned_month": null
      }'::jsonb
    )
  $$,
  'a trip she drove gives the shares of her passengers, not hers'
);

select results_eq(
  $$
    select
      m.trips -> 1 ->> 'driver_first_name',
      (m.trips -> 1 ->> 'is_driver')::boolean,
      (m.trips -> 1 ->> 'net_cents')::integer
      from public.get_my_month_trips('aaaaaaaa-0000-0000-0000-000000000001', '2025-11-01') m
  $$,
  $$ values ('Bob', false, -267) $$,
  'a trip she rode in costs her share'
);

select results_eq(
  $$
    select (m.trips -> 1 ->> 'participant_count')::integer
      from public.get_my_month_trips('aaaaaaaa-0000-0000-0000-000000000001', '2025-11-01') m
  $$,
  $$ values (3) $$,
  'an absent passenger is not a participant'
);

select results_eq(
  $$
    select
      (m.trips -> 0 ->> 'net_cents')::integer,
      (m.trips -> 0 ->> 'participant_count')::integer
      from public.get_my_month_trips('aaaaaaaa-0000-0000-0000-000000000001', '2025-11-01') m
  $$,
  $$ values (-267, 3) $$,
  'a corrected trip counts once, with its last shares'
);

select results_eq(
  $$
    select net_cents
      from public.get_my_month_trips('aaaaaaaa-0000-0000-0000-000000000001', '2025-11-18')
  $$,
  $$ values (66) $$,
  'any day of the month gives the month'
);

select results_eq(
  $$
    select net_cents, passenger_trip_count, driver_trip_count
      from public.get_my_month_trips('bbbbbbbb-0000-0000-0000-000000000001', '2025-11-01')
  $$,
  $$ values (-500, 1, 0) $$,
  'her other group has its own detail'
);

select results_eq(
  $$ select * from public.get_my_month_trips('aaaaaaaa-0000-0000-0000-000000000001', '2025-10-01') $$,
  $$ values (0, 0, 0, 0, 0, '[]'::jsonb) $$,
  'a month without a trip is empty'
);

-- ---------------------------------------------------------------------------
-- A trip validated after its month closed
-- ---------------------------------------------------------------------------
select results_eq(
  $$
    select
      m.net_cents,
      m.trips -> 0 ->> 'trip_id',
      (m.trips -> 0 ->> 'date')::date,
      (m.trips -> 0 ->> 'concerned_month')::date
      from public.get_my_month_trips(
        'aaaaaaaa-0000-0000-0000-000000000001', current_setting('test.current_month')::date
      ) m
  $$,
  $$
    values (
      400,
      'f1000000-0000-0000-0000-000000000007',
      current_setting('test.last_day')::date,
      current_setting('test.previous_month')::date
    )
  $$,
  'a late trip is listed in the month it is booked in, with the month it comes from'
);

select results_eq(
  $$
    select m.trips
      from public.get_my_month_trips(
        'aaaaaaaa-0000-0000-0000-000000000001', current_setting('test.previous_month')::date
      ) m
  $$,
  $$ values ('[]'::jsonb) $$,
  'and not in the closed month'
);

-- ---------------------------------------------------------------------------
-- A member who left and came back
-- ---------------------------------------------------------------------------
set local request.jwt.claim.sub to '55555555-5555-5555-5555-555555555555';
set local request.jwt.claims to '{"sub":"55555555-5555-5555-5555-555555555555","role":"authenticated"}';

select results_eq(
  $$
    select net_cents, passenger_cents, passenger_trip_count, driver_cents, driver_trip_count
      from public.get_my_month_trips('aaaaaaaa-0000-0000-0000-000000000001', '2025-11-01')
  $$,
  $$ values (233, 267, 1, 500, 1) $$,
  'Erin finds the trips of both her stays'
);

select results_eq(
  $$
    select net_cents, passenger_trip_count + driver_trip_count
      from public.get_my_month_trips('aaaaaaaa-0000-0000-0000-000000000001', '2025-11-01')
  $$,
  $$
    select net_cents, trip_count
      from public.list_my_open_months()
      where group_id = 'aaaaaaaa-0000-0000-0000-000000000001' and month = '2025-11-01'
  $$,
  'which add up to the balance of the month'
);

-- ---------------------------------------------------------------------------
-- A deleted account: Bob is gone
-- ---------------------------------------------------------------------------
reset role;

delete from auth.users where id = '22222222-2222-2222-2222-222222222222';

set local role authenticated;
set local request.jwt.claim.sub to '11111111-1111-1111-1111-111111111111';
set local request.jwt.claims to '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select results_eq(
  $$
    select net_cents
      from public.get_my_month_trips('aaaaaaaa-0000-0000-0000-000000000001', '2025-11-01')
  $$,
  $$ values (66) $$,
  'a deleted account changes no amount'
);

select results_eq(
  $$
    select m.trips -> 1 ->> 'driver_first_name'
      from public.get_my_month_trips('aaaaaaaa-0000-0000-0000-000000000001', '2025-11-01') m
  $$,
  $$ values (null::text) $$,
  'a driver who deleted their account has no first name left'
);

select results_eq(
  $$
    select m.trips -> 2 -> 'passenger_first_names'
      from public.get_my_month_trips('aaaaaaaa-0000-0000-0000-000000000001', '2025-11-01') m
  $$,
  $$ values ('["Chloé", null]'::jsonb) $$,
  'nor does a passenger, who is still listed'
);

-- ---------------------------------------------------------------------------
-- Privileges
-- ---------------------------------------------------------------------------
select is(
  has_function_privilege('authenticated', 'public.get_my_month_trips(uuid, date)', 'execute'),
  true,
  'a signed-in user may read the trips of a month'
);

select is(
  (select prosecdef from pg_proc where oid = 'public.get_my_month_trips(uuid, date)'::regprocedure),
  false,
  'the function reads with the rights of the caller'
);

set local role anon;

select throws_ok(
  $$ select * from public.get_my_month_trips('aaaaaaaa-0000-0000-0000-000000000001', '2025-11-01') $$,
  '42501', null,
  'an anonymous client reads nothing'
);

select * from finish();
rollback;
