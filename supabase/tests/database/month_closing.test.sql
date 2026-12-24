-- Closing a month: when it happens, which transfers settle it, where everyone stands
-- in the open months, and what becomes of a trip validated too late.
begin;
create extension if not exists pgtap with schema extensions;

select plan(37);

-- The late trips follow the calendar of the day the tests run. The last day of the
-- previous month is at most 31 days old, and 32 days ago is never in the current month.
select set_config('test.current_month', date_trunc('month', now() at time zone 'Europe/Paris')::date::text, true);
select set_config('test.last_day', (current_setting('test.current_month')::date - 1)::text, true);
select set_config('test.previous_month', date_trunc('month', current_setting('test.last_day')::timestamp)::date::text, true);
select set_config('test.old_day', ((now() at time zone 'Europe/Paris')::date - 32)::text, true);

-- Fixtures, written as the table owner. Group A, since June 2025: Alice, Bob, Chloé,
-- David, and Erin, who left on 15 September and came back on the 20th. Group L, three
-- months old: everyone.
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
  ('aaaaaaaa-0000-0000-0000-000000000001', 'Groupe A', 'Europe/Paris', '2025-06-10 08:00+00'),
  ('dddddddd-0000-0000-0000-000000000001', 'Groupe L', 'Europe/Paris', now() - interval '3 months');

insert into member (mbr_id, mbr_group_id, mbr_user_id, mbr_role, mbr_joined_at, mbr_left_at) values
  ('a0000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'ADMIN', '2025-06-10', null),
  ('a0000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'MEMBER', '2025-06-10', null),
  ('a0000000-0000-0000-0000-000000000003', 'aaaaaaaa-0000-0000-0000-000000000001', '33333333-3333-3333-3333-333333333333', 'MEMBER', '2025-06-10', null),
  ('a0000000-0000-0000-0000-000000000004', 'aaaaaaaa-0000-0000-0000-000000000001', '44444444-4444-4444-4444-444444444444', 'MEMBER', '2025-06-10', null),
  ('a0000000-0000-0000-0000-000000000005', 'aaaaaaaa-0000-0000-0000-000000000001', '55555555-5555-5555-5555-555555555555', 'MEMBER', '2025-06-10', '2025-09-15'),
  ('a0000000-0000-0000-0000-000000000006', 'aaaaaaaa-0000-0000-0000-000000000001', '55555555-5555-5555-5555-555555555555', 'MEMBER', '2025-09-20', null),
  ('d0000000-0000-0000-0000-000000000001', 'dddddddd-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'ADMIN', '2025-06-10', null),
  ('d0000000-0000-0000-0000-000000000002', 'dddddddd-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'MEMBER', '2025-06-10', null),
  ('d0000000-0000-0000-0000-000000000003', 'dddddddd-0000-0000-0000-000000000001', '33333333-3333-3333-3333-333333333333', 'MEMBER', '2025-06-10', null),
  ('d0000000-0000-0000-0000-000000000004', 'dddddddd-0000-0000-0000-000000000001', '44444444-4444-4444-4444-444444444444', 'MEMBER', '2025-06-10', null),
  ('d0000000-0000-0000-0000-000000000005', 'dddddddd-0000-0000-0000-000000000001', '55555555-5555-5555-5555-555555555555', 'MEMBER', '2025-06-10', null),
  ('d0000000-0000-0000-0000-000000000006', 'dddddddd-0000-0000-0000-000000000001', '66666666-6666-6666-6666-666666666666', 'MEMBER', '2025-06-10', null),
  ('d0000000-0000-0000-0000-000000000007', 'dddddddd-0000-0000-0000-000000000001', '77777777-7777-7777-7777-777777777777', 'MEMBER', '2025-06-10', null),
  ('d0000000-0000-0000-0000-000000000008', 'dddddddd-0000-0000-0000-000000000001', '88888888-8888-8888-8888-888888888888', 'MEMBER', '2025-06-10', null);

-- Group A. June: one share. September: Erin owes for her first stay and is owed for
-- the second. October: Bob and Chloé are even. November: two creditors, two debtors,
-- and the payment of an earlier month.
insert into ledger_entry (lge_group_id, lge_debtor_id, lge_creditor_id, lge_amount_cents, lge_kind, lge_origin_id, lge_month) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001', 120, 'TRIP_SHARE', gen_random_uuid(), '2025-06-01'),
  ('aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000005', 'a0000000-0000-0000-0000-000000000001', 300, 'TRIP_SHARE', gen_random_uuid(), '2025-09-01'),
  ('aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000006', 100, 'TRIP_SHARE', gen_random_uuid(), '2025-09-01'),
  ('aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000003', 100, 'TRIP_SHARE', gen_random_uuid(), '2025-10-01'),
  ('aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000002', 100, 'TRIP_SHARE', gen_random_uuid(), '2025-10-01'),
  ('aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000001', 500, 'TRIP_SHARE', gen_random_uuid(), '2025-11-01'),
  ('aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000004', 'a0000000-0000-0000-0000-000000000001', 200, 'TRIP_SHARE', gen_random_uuid(), '2025-11-01'),
  ('aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000004', 'a0000000-0000-0000-0000-000000000002', 300, 'TRIP_SHARE', gen_random_uuid(), '2025-11-01'),
  ('aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000003', 100, 'TRIP_SHARE', gen_random_uuid(), '2025-11-01'),
  ('aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', 120, 'PAYMENT', gen_random_uuid(), '2025-11-01');

-- Group L, the last day of the previous month: Alice drives Bob, Chloé and Henri
-- (trip 1), David drives Erin (trip 2), Frank drives Grace (trip 3). Alice also drove
-- Bob 32 days ago (trip 4).
insert into trip (trp_id, trp_group_id, trp_driver_id, trp_date, trp_price_cents, trp_seats, trp_departure_time, trp_return_time) values
  ('f1000000-0000-0000-0000-000000000001', 'dddddddd-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000001', current_setting('test.last_day')::date, 800, 4, '08:00', '18:00'),
  ('f1000000-0000-0000-0000-000000000002', 'dddddddd-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000004', current_setting('test.last_day')::date, 800, 4, '08:00', '18:00'),
  ('f1000000-0000-0000-0000-000000000003', 'dddddddd-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000006', current_setting('test.last_day')::date, 800, 4, '08:00', '18:00'),
  ('f1000000-0000-0000-0000-000000000004', 'dddddddd-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000001', current_setting('test.old_day')::date, 800, 4, '08:00', '18:00');

insert into trip_member (tmb_trip_id, tmb_group_id, tmb_member_id) values
  ('f1000000-0000-0000-0000-000000000001', 'dddddddd-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000002'),
  ('f1000000-0000-0000-0000-000000000001', 'dddddddd-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000003'),
  ('f1000000-0000-0000-0000-000000000001', 'dddddddd-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000008'),
  ('f1000000-0000-0000-0000-000000000002', 'dddddddd-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000005'),
  ('f1000000-0000-0000-0000-000000000003', 'dddddddd-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000007'),
  ('f1000000-0000-0000-0000-000000000004', 'dddddddd-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000002');

-- ---------------------------------------------------------------------------
-- The transfers that settle a set of balances
-- ---------------------------------------------------------------------------
select is_empty(
  $$ select * from private.settle_balances(null, null) $$,
  'a month without any balance takes no transfer'
);

select set_eq(
  $$
    select * from private.settle_balances(
      array[
        'a0000000-0000-0000-0000-000000000004', 'a0000000-0000-0000-0000-000000000002',
        'a0000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000001'
      ]::uuid[],
      array[-300, 300, -300, 300]
    )
  $$,
  $$
    values
      ('a0000000-0000-0000-0000-000000000003'::uuid, 'a0000000-0000-0000-0000-000000000001'::uuid, 300),
      ('a0000000-0000-0000-0000-000000000004'::uuid, 'a0000000-0000-0000-0000-000000000002'::uuid, 300)
  $$,
  'equal balances are settled in the order of the members, however they are given'
);

create temporary table person_balance (member_id uuid, net_cents integer);
insert into person_balance values
  ('c0000000-0000-0000-0000-000000000001', -901),
  ('c0000000-0000-0000-0000-000000000002', -334),
  ('c0000000-0000-0000-0000-000000000003', -1),
  ('c0000000-0000-0000-0000-000000000004', 267),
  ('c0000000-0000-0000-0000-000000000005', 400),
  ('c0000000-0000-0000-0000-000000000006', 569);
create temporary view person_transfer as
  select s.*
    from (
      select array_agg(b.member_id) as member_ids, array_agg(b.net_cents) as net_cents
        from person_balance b
    ) given
    cross join lateral private.settle_balances(given.member_ids, given.net_cents) s;

select cmp_ok(
  (select count(*)::integer from person_transfer), '<', 6,
  'a month takes fewer transfers than people'
);

select is_empty(
  $$
    select b.member_id
      from person_balance b
      where b.net_cents
        + coalesce((select sum(t.amount_cents) from person_transfer t where t.debtor_id = b.member_id), 0)
        - coalesce((select sum(t.amount_cents) from person_transfer t where t.creditor_id = b.member_id), 0) <> 0
  $$,
  'the transfers bring every balance to zero, to the cent'
);

-- ---------------------------------------------------------------------------
-- When a month closes: at 09:00 in Paris, in summer (07:00 UTC) and in winter (08:00)
-- ---------------------------------------------------------------------------
select private.close_due_months('2025-07-01 06:59+00');

select is_empty(
  $$ select * from month_closing where mcl_group_id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  'a month stays open on the 1st until 09:00'
);

select private.close_due_months('2025-07-01 07:00+00');

select results_eq(
  $$ select mcl_month from month_closing where mcl_group_id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  $$ values ('2025-06-01'::date) $$,
  'a month closes on the 1st of the next one at 09:00, from the creation of the group on'
);

select private.close_due_months('2025-12-01 07:59+00');

select results_eq(
  $$
    select mcl_month from month_closing
    where mcl_group_id = 'aaaaaaaa-0000-0000-0000-000000000001'
    order by mcl_month
  $$,
  $$
    values ('2025-06-01'::date), ('2025-07-01'::date), ('2025-08-01'::date), ('2025-09-01'::date),
      ('2025-10-01'::date)
  $$,
  'the missed closings are caught up, and the last month still waits for 09:00 in winter'
);

select private.close_due_months('2025-12-01 08:00+00');

select results_eq(
  $$ select max(mcl_month) from month_closing where mcl_group_id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  $$ values ('2025-11-01'::date) $$,
  'the last month closes at 09:00 in winter too'
);

-- ---------------------------------------------------------------------------
-- What a closing writes
-- ---------------------------------------------------------------------------
create temporary view written_transfer as
  select trf_group_id as group_id, trf_month as month, trf_debtor_id as debtor_id,
      trf_creditor_id as creditor_id, trf_amount_cents as amount_cents
    from transfer;

select results_eq(
  $$ select debtor_id, creditor_id, amount_cents from written_transfer where month = '2025-06-01' $$,
  $$ values ('a0000000-0000-0000-0000-000000000002'::uuid, 'a0000000-0000-0000-0000-000000000001'::uuid, 120) $$,
  'one share gives one transfer'
);

select results_eq(
  $$ select debtor_id, creditor_id, amount_cents from written_transfer where month = '2025-09-01' $$,
  $$ values ('a0000000-0000-0000-0000-000000000006'::uuid, 'a0000000-0000-0000-0000-000000000001'::uuid, 200) $$,
  'someone who left and came back has one balance, under their last stay'
);

select is_empty(
  $$ select * from written_transfer where month = '2025-10-01' $$,
  'a month where everyone is even takes no transfer'
);

-- Alice +700, Bob +200, Chloé -400, David -500.
select set_eq(
  $$ select debtor_id, creditor_id, amount_cents from written_transfer where month = '2025-11-01' $$,
  $$
    values
      ('a0000000-0000-0000-0000-000000000004'::uuid, 'a0000000-0000-0000-0000-000000000001'::uuid, 500),
      ('a0000000-0000-0000-0000-000000000003'::uuid, 'a0000000-0000-0000-0000-000000000001'::uuid, 200),
      ('a0000000-0000-0000-0000-000000000003'::uuid, 'a0000000-0000-0000-0000-000000000002'::uuid, 200)
  $$,
  'the biggest debtor pays the biggest creditor, and the payment of an earlier month is left out'
);

select results_eq(
  $$
    select mms_member_id, mms_net_cents from member_month_share
    where mms_group_id = 'aaaaaaaa-0000-0000-0000-000000000001' and mms_month = '2025-11-01'
    order by mms_member_id
  $$,
  $$
    values
      ('a0000000-0000-0000-0000-000000000001'::uuid, 700),
      ('a0000000-0000-0000-0000-000000000002'::uuid, 200),
      ('a0000000-0000-0000-0000-000000000003'::uuid, -400),
      ('a0000000-0000-0000-0000-000000000004'::uuid, -500)
  $$,
  'the shares of a month do not count the payments'
);

select private.close_due_months('2025-12-01 08:00+00');
select private.close_month('aaaaaaaa-0000-0000-0000-000000000001', '2025-11-01');

select results_eq(
  $$ select count(*)::integer from written_transfer where group_id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  $$ values (5) $$,
  'closing a month again writes nothing more'
);

-- ---------------------------------------------------------------------------
-- Where everyone stands before the closing of the previous month
-- ---------------------------------------------------------------------------
create temporary view my_open_month as
  select month, is_current, net_cents, trip_count, to_validate_count
    from public.list_my_open_months()
    where group_name = 'Groupe L' and month >= current_setting('test.previous_month')::date;
grant select on my_open_month to authenticated;
alter view my_open_month set (security_invoker = true);

set local role authenticated;

select throws_ok(
  $$ select * from public.list_my_open_months() $$,
  'P0001', 'NOT_AUTHENTICATED',
  'the open months need a session'
);

set local request.jwt.claim.sub to '66666666-6666-6666-6666-666666666666';
set local request.jwt.claims to '{"sub":"66666666-6666-6666-6666-666666666666","role":"authenticated"}';

select lives_ok(
  $$
    select public.validate_trip(
      'f1000000-0000-0000-0000-000000000003', 800, null,
      array['d0000000-0000-0000-0000-000000000007']::uuid[], '{}', '{}'
    )
  $$,
  'Frank validates his trip in time'
);

select results_eq(
  $$ select * from my_open_month $$,
  $$
    values
      (current_setting('test.current_month')::date, true, 0, 0, 0),
      (current_setting('test.previous_month')::date, false, 400, 1, 0)
  $$,
  'a driver is owed the share of their passenger, in the month of the trip'
);

set local request.jwt.claim.sub to '77777777-7777-7777-7777-777777777777';
set local request.jwt.claims to '{"sub":"77777777-7777-7777-7777-777777777777","role":"authenticated"}';

select results_eq(
  $$ select * from my_open_month $$,
  $$
    values
      (current_setting('test.current_month')::date, true, 0, 0, 0),
      (current_setting('test.previous_month')::date, false, -400, 1, 0)
  $$,
  'a passenger owes theirs'
);

set local request.jwt.claim.sub to '55555555-5555-5555-5555-555555555555';
set local request.jwt.claims to '{"sub":"55555555-5555-5555-5555-555555555555","role":"authenticated"}';

select results_eq(
  $$ select * from my_open_month $$,
  $$
    values
      (current_setting('test.current_month')::date, true, 0, 0, 0),
      (current_setting('test.previous_month')::date, false, 0, 0, 1)
  $$,
  'a trip nobody validated yet waits in its own month, and moves no amount'
);

-- ---------------------------------------------------------------------------
-- After the closing: a forgotten trip still counts, in the current month
-- ---------------------------------------------------------------------------
reset role;

select private.close_due_months(
  (current_setting('test.current_month')::timestamp + interval '9 hours') at time zone 'Europe/Paris'
);

set local role authenticated;

select results_eq(
  $$ select * from my_open_month $$,
  $$ values (current_setting('test.current_month')::date, true, 0, 0, 1) $$,
  'a forgotten trip waits in the current month once its own is closed'
);

set local request.jwt.claim.sub to '11111111-1111-1111-1111-111111111111';
set local request.jwt.claims to '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select results_eq(
  $$ select to_validate_count from my_open_month $$,
  $$ values (1) $$,
  'a trip of a closed month more than 31 days old waits no more'
);

select lives_ok(
  $$
    select public.validate_trip(
      'f1000000-0000-0000-0000-000000000001', 800, null,
      array['d0000000-0000-0000-0000-000000000002', 'd0000000-0000-0000-0000-000000000008']::uuid[],
      array['d0000000-0000-0000-0000-000000000003']::uuid[], '{}'
    )
  $$,
  'Alice validates a forgotten trip, without Chloé'
);

select results_eq(
  $$ select * from my_open_month $$,
  $$ values (current_setting('test.current_month')::date, true, 534, 1, 0) $$,
  'the forgotten trip counts in the current month'
);

select results_eq(
  $$
    select passenger_share_cents, driver_share_cents
    from public.list_my_trips(current_setting('test.last_day')::date, current_setting('test.last_day')::date)
    where trip_id = 'f1000000-0000-0000-0000-000000000001'
  $$,
  $$ values (267, 266) $$,
  'the shares of a forgotten trip are read like the others: the driver absorbs the cent'
);

select throws_ok(
  $$
    select public.validate_trip(
      'f1000000-0000-0000-0000-000000000001', 800, null,
      array['d0000000-0000-0000-0000-000000000002']::uuid[], '{}', '{}'
    )
  $$,
  'P0001', 'MONTH_CLOSED',
  'a forgotten trip is validated once, and not corrected'
);

select throws_ok(
  $$
    select public.validate_trip(
      'f1000000-0000-0000-0000-000000000004', 800, null,
      array['d0000000-0000-0000-0000-000000000002']::uuid[], '{}', '{}'
    )
  $$,
  'P0001', 'MONTH_CLOSED',
  'a trip of a closed month is not validated after 31 days'
);

select throws_ok(
  $$
    select public.cancel_trip(
      'f1000000-0000-0000-0000-000000000004', array['d0000000-0000-0000-0000-000000000002']::uuid[]
    )
  $$,
  'P0001', 'MONTH_CLOSED',
  'nor cancelled'
);

set local request.jwt.claim.sub to '66666666-6666-6666-6666-666666666666';
set local request.jwt.claims to '{"sub":"66666666-6666-6666-6666-666666666666","role":"authenticated"}';

select throws_ok(
  $$
    select public.validate_trip(
      'f1000000-0000-0000-0000-000000000003', 800, null,
      '{}', array['d0000000-0000-0000-0000-000000000007']::uuid[], '{}'
    )
  $$,
  'P0001', 'MONTH_CLOSED',
  'a trip validated in time is not corrected once its month is closed'
);

set local request.jwt.claim.sub to '44444444-4444-4444-4444-444444444444';
set local request.jwt.claims to '{"sub":"44444444-4444-4444-4444-444444444444","role":"authenticated"}';

select lives_ok(
  $$
    select public.cancel_trip(
      'f1000000-0000-0000-0000-000000000002', array['d0000000-0000-0000-0000-000000000005']::uuid[]
    )
  $$,
  'David cancels a forgotten trip that did not take place'
);

select results_eq(
  $$ select * from my_open_month $$,
  $$ values (current_setting('test.current_month')::date, true, 0, 0, 0) $$,
  'a cancelled trip waits no more and moves no amount'
);

reset role;

select set_eq(
  $$
    select lge_debtor_id, lge_creditor_id, lge_amount_cents, lge_author_id, lge_month,
        lge_concerned_month, lge_reason::text
      from ledger_entry
      where lge_kind = 'ADJUSTMENT' and lge_origin_id = 'f1000000-0000-0000-0000-000000000001'
  $$,
  $$
    values
      ('d0000000-0000-0000-0000-000000000002'::uuid, 'd0000000-0000-0000-0000-000000000001'::uuid, 267,
        'd0000000-0000-0000-0000-000000000001'::uuid, current_setting('test.current_month')::date,
        current_setting('test.previous_month')::date, 'LATE_VALIDATION'),
      ('d0000000-0000-0000-0000-000000000008'::uuid, 'd0000000-0000-0000-0000-000000000001'::uuid, 267,
        'd0000000-0000-0000-0000-000000000001'::uuid, current_setting('test.current_month')::date,
        current_setting('test.previous_month')::date, 'LATE_VALIDATION')
  $$,
  'a forgotten trip is booked for those who rode, with the month it comes from'
);

select results_eq(
  $$
    select debtor_id, creditor_id, amount_cents from written_transfer
    where group_id = 'dddddddd-0000-0000-0000-000000000001'
  $$,
  $$ values ('d0000000-0000-0000-0000-000000000007'::uuid, 'd0000000-0000-0000-0000-000000000006'::uuid, 400) $$,
  'the closed month keeps the transfers it was closed with'
);

-- ---------------------------------------------------------------------------
-- Who may close, and when it runs
-- ---------------------------------------------------------------------------
set local role authenticated;

select throws_ok(
  $$ select private.close_due_months(now()) $$,
  '42501', null,
  'a member does not run the closing'
);

select throws_ok(
  $$ select private.close_month('aaaaaaaa-0000-0000-0000-000000000001', '2025-12-01') $$,
  '42501', null,
  'a member does not close a month'
);

select throws_ok(
  $$ select private.settle_orphan_transfers() $$,
  '42501', null,
  'a member does not settle the transfers of deleted accounts'
);

set local role anon;

select throws_ok(
  $$ select * from public.list_my_open_months() $$,
  '42501', null,
  'an anonymous client does not read the open months'
);

reset role;

select results_eq(
  $$
    select jobname::text, schedule::text from cron.job
    where jobname in ('close-due-months', 'settle-orphan-transfers')
    order by jobname::text
  $$,
  $$ values ('close-due-months', '0 7,8 * * *'), ('settle-orphan-transfers', '30 8 * * *') $$,
  'the closing runs every day at 09:00 in Paris, whatever the season'
);

select * from finish();
rollback;
