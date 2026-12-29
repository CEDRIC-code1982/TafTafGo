-- The history of the closed months of a group: which months a member finds, their
-- balance, their trips and the transfers of each, and who may read them.
begin;
create extension if not exists pgtap with schema extensions;

select plan(21);

-- A late validation is booked in the month the tests run.
select set_config('test.current_month', date_trunc('month', now() at time zone 'Europe/Paris')::date::text, true);
select set_config('test.last_day', (current_setting('test.current_month')::date - 1)::text, true);
select set_config('test.previous_month', date_trunc('month', current_setting('test.last_day')::timestamp)::date::text, true);

-- Fixtures, written as the table owner. Group A: Alice, Bob, Chloé, who arrived on
-- 1 November at 00:30 in Paris, still October in UTC, David, who left at the end of
-- November, and Erin, who arrived in October, left on 15 November and came back on the
-- 20th. Group B, in Nouméa: Frank, and Alice, who arrived on 1 November at 01:00 there,
-- still October in Paris. Group C: Frank alone, nothing closed yet.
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
  ('bbbbbbbb-0000-0000-0000-000000000001', 'Groupe B', 'Pacific/Noumea', '2025-09-01 08:00+00'),
  ('cccccccc-0000-0000-0000-000000000001', 'Groupe C', 'Europe/Paris', '2025-09-01 08:00+00');

insert into member (mbr_id, mbr_group_id, mbr_user_id, mbr_role, mbr_joined_at, mbr_left_at) values
  ('a0000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'ADMIN', '2025-09-01 08:00+00', null),
  ('a0000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'MEMBER', '2025-09-01 08:00+00', null),
  ('a0000000-0000-0000-0000-000000000003', 'aaaaaaaa-0000-0000-0000-000000000001', '33333333-3333-3333-3333-333333333333', 'MEMBER', '2025-10-31 23:30+00', null),
  ('a0000000-0000-0000-0000-000000000004', 'aaaaaaaa-0000-0000-0000-000000000001', '44444444-4444-4444-4444-444444444444', 'MEMBER', '2025-09-01 08:00+00', '2025-11-30 08:00+00'),
  ('a0000000-0000-0000-0000-000000000005', 'aaaaaaaa-0000-0000-0000-000000000001', '55555555-5555-5555-5555-555555555555', 'MEMBER', '2025-10-10 08:00+00', '2025-11-15 08:00+00'),
  ('a0000000-0000-0000-0000-000000000006', 'aaaaaaaa-0000-0000-0000-000000000001', '55555555-5555-5555-5555-555555555555', 'MEMBER', '2025-11-20 08:00+00', null),
  ('b0000000-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'MEMBER', '2025-10-31 14:00+00', null),
  ('b0000000-0000-0000-0000-000000000006', 'bbbbbbbb-0000-0000-0000-000000000001', '66666666-6666-6666-6666-666666666666', 'ADMIN', '2025-09-01 08:00+00', null),
  ('c0000000-0000-0000-0000-000000000006', 'cccccccc-0000-0000-0000-000000000001', '66666666-6666-6666-6666-666666666666', 'ADMIN', '2025-09-01 08:00+00', null);

-- Group A. September: Alice drives Bob (trip 1). October: Erin drives Bob (trip 2).
-- November: Alice drives Bob and Chloé (trip 3), Erin drives Alice during her first stay
-- (trip 4), Bob drives her during the second (trip 5). December: nothing. January, never
-- closed: Alice drives Bob (trip 7). Last month: Alice drives Chloé, validated too late
-- (trip 6). Group B, November: Frank drives Alice (trip 8).
insert into trip (trp_id, trp_group_id, trp_driver_id, trp_date, trp_price_cents, trp_seats, trp_departure_time, trp_return_time) values
  ('f1000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', '2025-09-10', 800, 4, '08:00', '18:00'),
  ('f1000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000005', '2025-10-14', 1000, 4, '08:00', '18:00'),
  ('f1000000-0000-0000-0000-000000000003', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', '2025-11-03', 900, 4, '08:00', '18:00'),
  ('f1000000-0000-0000-0000-000000000004', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000005', '2025-11-12', 800, 4, '08:00', '18:00'),
  ('f1000000-0000-0000-0000-000000000005', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', '2025-11-25', 500, 4, '08:00', '18:00'),
  ('f1000000-0000-0000-0000-000000000006', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', current_setting('test.last_day')::date, 800, 4, '08:00', '18:00'),
  ('f1000000-0000-0000-0000-000000000007', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', '2026-01-08', 200, 4, '08:00', '18:00'),
  ('f1000000-0000-0000-0000-000000000008', 'bbbbbbbb-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000006', '2025-11-05', 1000, 4, '08:00', '18:00'),
  ('f1000000-0000-0000-0000-000000000009', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000003', '2025-11-18', 700, 4, '08:00', '18:00');

-- Trip 3 was first validated with Bob alone, then corrected. Trip 9, driven by Chloé,
-- was validated with Alice, who was then marked absent: nothing is left of it.
insert into ledger_entry (lge_id, lge_group_id, lge_debtor_id, lge_creditor_id, lge_amount_cents, lge_kind, lge_origin_id, lge_month) values
  ('e0000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001', 450, 'TRIP_SHARE', 'f1000000-0000-0000-0000-000000000003', '2025-11-01'),
  ('e0000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000003', 350, 'TRIP_SHARE', 'f1000000-0000-0000-0000-000000000009', '2025-11-01');
insert into ledger_entry (lge_group_id, lge_debtor_id, lge_creditor_id, lge_amount_cents, lge_kind, lge_origin_id, lge_reversed_id, lge_month) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001', 400, 'TRIP_SHARE', 'f1000000-0000-0000-0000-000000000001', null, '2025-09-01'),
  ('aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000005', 500, 'TRIP_SHARE', 'f1000000-0000-0000-0000-000000000002', null, '2025-10-01'),
  ('aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', 450, 'REVERSAL', 'f1000000-0000-0000-0000-000000000003', 'e0000000-0000-0000-0000-000000000001', '2025-11-01'),
  ('aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000001', 350, 'REVERSAL', 'f1000000-0000-0000-0000-000000000009', 'e0000000-0000-0000-0000-000000000002', '2025-11-01'),
  ('aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001', 300, 'TRIP_SHARE', 'f1000000-0000-0000-0000-000000000003', null, '2025-11-01'),
  ('aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000001', 300, 'TRIP_SHARE', 'f1000000-0000-0000-0000-000000000003', null, '2025-11-01'),
  ('aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000005', 400, 'TRIP_SHARE', 'f1000000-0000-0000-0000-000000000004', null, '2025-11-01'),
  ('aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000006', 'a0000000-0000-0000-0000-000000000002', 250, 'TRIP_SHARE', 'f1000000-0000-0000-0000-000000000005', null, '2025-11-01'),
  ('aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001', 100, 'TRIP_SHARE', 'f1000000-0000-0000-0000-000000000007', null, '2026-01-01'),
  ('bbbbbbbb-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000006', 500, 'TRIP_SHARE', 'f1000000-0000-0000-0000-000000000008', null, '2025-11-01'),
  -- Bob paid September to Alice in November: not a trip, and not in the balance.
  ('aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', 400, 'PAYMENT', 'e1000000-0000-0000-0000-000000000001', null, '2025-11-01');

-- September is settled. October closed during the first stay of Erin, and awaits her
-- confirmation. The server closes the other months, and writes their transfers.
insert into month_closing (mcl_group_id, mcl_month) values
  ('aaaaaaaa-0000-0000-0000-000000000001', '2025-09-01'),
  ('aaaaaaaa-0000-0000-0000-000000000001', '2025-10-01');

insert into transfer (trf_id, trf_group_id, trf_month, trf_debtor_id, trf_creditor_id, trf_amount_cents, trf_declared_at, trf_confirmed_at) values
  ('e1000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', '2025-09-01', 'a0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001', 400, '2025-11-02', '2025-11-03'),
  ('e1000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000001', '2025-10-01', 'a0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000005', 500, '2025-11-04', null);

select private.close_month('aaaaaaaa-0000-0000-0000-000000000001', '2025-11-01');
select private.close_month('aaaaaaaa-0000-0000-0000-000000000001', '2025-12-01');
select private.close_month('bbbbbbbb-0000-0000-0000-000000000001', '2025-10-01');
select private.close_month('bbbbbbbb-0000-0000-0000-000000000001', '2025-11-01');
select private.close_month('aaaaaaaa-0000-0000-0000-000000000001', current_setting('test.previous_month')::date);

insert into ledger_entry (lge_group_id, lge_debtor_id, lge_creditor_id, lge_amount_cents, lge_kind, lge_origin_id, lge_month, lge_concerned_month, lge_reason) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000001', 400, 'ADJUSTMENT', 'f1000000-0000-0000-0000-000000000006', current_setting('test.current_month')::date, current_setting('test.previous_month')::date, 'LATE_VALIDATION');

-- Closed ahead of its time, to find the late trip in a closed month.
select private.close_month('aaaaaaaa-0000-0000-0000-000000000001', current_setting('test.current_month')::date);

-- ---------------------------------------------------------------------------
-- Who may read
-- ---------------------------------------------------------------------------
set local role authenticated;

select throws_ok(
  $$ select * from public.list_closed_month_history('aaaaaaaa-0000-0000-0000-000000000001') $$,
  'P0001', 'NOT_AUTHENTICATED',
  'a session without a user reads nothing'
);

set local request.jwt.claim.sub to '66666666-6666-6666-6666-666666666666';
set local request.jwt.claims to '{"sub":"66666666-6666-6666-6666-666666666666","role":"authenticated"}';

select throws_ok(
  $$ select * from public.list_closed_month_history('aaaaaaaa-0000-0000-0000-000000000001') $$,
  'P0001', 'NOT_MEMBER',
  'a user of another group reads nothing'
);

select is_empty(
  $$ select * from public.list_closed_month_history('cccccccc-0000-0000-0000-000000000001') $$,
  'a group without a closed month has no history'
);

set local request.jwt.claim.sub to '44444444-4444-4444-4444-444444444444';
set local request.jwt.claims to '{"sub":"44444444-4444-4444-4444-444444444444","role":"authenticated"}';

select throws_ok(
  $$ select * from public.list_closed_month_history('aaaaaaaa-0000-0000-0000-000000000001') $$,
  'P0001', 'NOT_MEMBER',
  'a former member reads nothing'
);

-- ---------------------------------------------------------------------------
-- A member since the first month
-- ---------------------------------------------------------------------------
set local request.jwt.claim.sub to '11111111-1111-1111-1111-111111111111';
set local request.jwt.claims to '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select results_eq(
  $$
    select month, net_cents, trip_count, jsonb_array_length(transfers)
      from public.list_closed_month_history('aaaaaaaa-0000-0000-0000-000000000001')
  $$,
  $$
    values
      (current_setting('test.current_month')::date, 400, 1, 1),
      (current_setting('test.previous_month')::date, 0, 0, 0),
      ('2025-12-01'::date, 0, 0, 0),
      ('2025-11-01'::date, 200, 2, 3),
      ('2025-10-01'::date, 0, 0, 1),
      ('2025-09-01'::date, 400, 1, 1)
  $$,
  'Alice finds every closed month, newest first, settled or not, and no open one'
);

select results_eq(
  $$
    select h.month, h.net_cents, h.trip_count
      from public.list_closed_month_history('aaaaaaaa-0000-0000-0000-000000000001') h
  $$,
  $$
    select h.month, m.net_cents, m.passenger_trip_count + m.driver_trip_count
      from public.list_closed_month_history('aaaaaaaa-0000-0000-0000-000000000001') h
      cross join lateral public.get_my_month_trips(
        'aaaaaaaa-0000-0000-0000-000000000001', h.month
      ) m
      order by h.month desc
  $$,
  'each month agrees with the detail of its trips'
);

select results_eq(
  $$
    select h.month, h.net_cents
      from public.list_closed_month_history('aaaaaaaa-0000-0000-0000-000000000001') h
  $$,
  $$
    select
      h.month,
      coalesce(sum(
        case
          when (t.item -> 'creditor' ->> 'is_me')::boolean then (t.item ->> 'amount_cents')::integer
          when (t.item -> 'debtor' ->> 'is_me')::boolean then -(t.item ->> 'amount_cents')::integer
          else 0
        end
      ), 0)::integer
      from public.list_closed_month_history('aaaaaaaa-0000-0000-0000-000000000001') h
      left join lateral jsonb_array_elements(h.transfers) as t (item) on true
      group by h.month
      order by h.month desc
  $$,
  'her transfers of a month come to her balance'
);

select results_eq(
  $$
    select transfers
      from public.list_closed_month_history('aaaaaaaa-0000-0000-0000-000000000001')
      where month = '2025-09-01'
  $$,
  $$
    values (
      '[{
        "transfer_id": "e1000000-0000-0000-0000-000000000001",
        "debtor": {"member_id": "a0000000-0000-0000-0000-000000000002", "first_name": "Bob", "is_me": false},
        "creditor": {"member_id": "a0000000-0000-0000-0000-000000000001", "first_name": "Alice", "is_me": true},
        "amount_cents": 400,
        "status": "CONFIRMED"
      }]'::jsonb
    )
  $$,
  'a settled month gives its confirmed transfer'
);

select results_eq(
  $$
    select
      t.item -> 'debtor' ->> 'first_name',
      t.item -> 'creditor' ->> 'first_name',
      (t.item ->> 'amount_cents')::integer,
      t.item ->> 'status'
      from public.list_closed_month_history('aaaaaaaa-0000-0000-0000-000000000001') h
      cross join lateral jsonb_array_elements(h.transfers) with ordinality as t (item, item_rank)
      where h.month = '2025-11-01'
      order by t.item_rank
  $$,
  $$
    values
      ('Chloé', 'Alice', 200, 'TO_PAY'),
      ('Chloé', 'Erin', 100, 'TO_PAY'),
      ('Bob', 'Erin', 50, 'TO_PAY')
  $$,
  'a month gives the transfers of the whole group, the biggest first'
);

select results_eq(
  $$
    select transfers -> 0 ->> 'status'
      from public.list_closed_month_history('aaaaaaaa-0000-0000-0000-000000000001')
      where month = '2025-10-01'
  $$,
  $$ values ('DECLARED') $$,
  'a month without a trip of hers still gives the transfers of the others'
);

select results_eq(
  $$
    select c.month, c.transfers
      from public.list_my_closed_months() c
      where c.group_id = 'aaaaaaaa-0000-0000-0000-000000000001'
      order by c.month desc
  $$,
  $$
    select h.month, h.transfers
      from public.list_closed_month_history('aaaaaaaa-0000-0000-0000-000000000001') h
      where h.month in (
        current_setting('test.current_month')::date, '2025-11-01'::date, '2025-10-01'::date
      )
      order by h.month desc
  $$,
  'the months left to settle hold the same transfers in both lists'
);

select results_eq(
  $$
    select
      month,
      net_cents,
      trip_count,
      transfers -> 0 -> 'debtor' ->> 'first_name',
      (transfers -> 0 -> 'debtor' ->> 'is_me')::boolean
      from public.list_closed_month_history('bbbbbbbb-0000-0000-0000-000000000001')
  $$,
  $$ values ('2025-11-01'::date, -500, 1, 'Alice', true) $$,
  'her other group has its own history, from her arrival there, at its own time'
);

-- ---------------------------------------------------------------------------
-- A newcomer
-- ---------------------------------------------------------------------------
set local request.jwt.claim.sub to '33333333-3333-3333-3333-333333333333';
set local request.jwt.claims to '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';

select results_eq(
  $$
    select month, net_cents, trip_count
      from public.list_closed_month_history('aaaaaaaa-0000-0000-0000-000000000001')
  $$,
  $$
    values
      (current_setting('test.current_month')::date, -400, 1),
      (current_setting('test.previous_month')::date, 0, 0),
      ('2025-12-01'::date, 0, 0),
      ('2025-11-01'::date, -300, 1)
  $$,
  'the history starts with the month of arrival, at the time of the group'
);

-- ---------------------------------------------------------------------------
-- A member who left and came back
-- ---------------------------------------------------------------------------
set local request.jwt.claim.sub to '55555555-5555-5555-5555-555555555555';
set local request.jwt.claims to '{"sub":"55555555-5555-5555-5555-555555555555","role":"authenticated"}';

select results_eq(
  $$
    select month, net_cents, trip_count
      from public.list_closed_month_history('aaaaaaaa-0000-0000-0000-000000000001')
  $$,
  $$
    values
      (current_setting('test.current_month')::date, 0, 0),
      (current_setting('test.previous_month')::date, 0, 0),
      ('2025-12-01'::date, 0, 0),
      ('2025-11-01'::date, 150, 2),
      ('2025-10-01'::date, 500, 1)
  $$,
  'Erin finds the months and the trips of both her stays, from her first arrival'
);

select results_eq(
  $$
    select h.month, bool_or((t.item -> 'creditor' ->> 'is_me')::boolean)
      from public.list_closed_month_history('aaaaaaaa-0000-0000-0000-000000000001') h
      cross join lateral jsonb_array_elements(h.transfers) as t (item)
      where h.month < '2025-12-01'
      group by h.month
      order by h.month desc
  $$,
  $$ values ('2025-11-01'::date, true), ('2025-10-01'::date, true) $$,
  'a transfer of either stay is hers'
);

-- David comes back: nothing he took part in is lost.
reset role;

insert into member (mbr_id, mbr_group_id, mbr_user_id, mbr_role, mbr_joined_at) values
  ('a0000000-0000-0000-0000-000000000007', 'aaaaaaaa-0000-0000-0000-000000000001', '44444444-4444-4444-4444-444444444444', 'MEMBER', now());

set local role authenticated;
set local request.jwt.claim.sub to '44444444-4444-4444-4444-444444444444';
set local request.jwt.claims to '{"sub":"44444444-4444-4444-4444-444444444444","role":"authenticated"}';

select results_eq(
  $$
    select count(*)::integer, min(month)
      from public.list_closed_month_history('aaaaaaaa-0000-0000-0000-000000000001')
  $$,
  $$ values (6, '2025-09-01'::date) $$,
  'coming back to the group brings the whole history back'
);

-- ---------------------------------------------------------------------------
-- Deleted accounts: Bob and Erin are gone
-- ---------------------------------------------------------------------------
reset role;

delete from auth.users
  where id in ('22222222-2222-2222-2222-222222222222', '55555555-5555-5555-5555-555555555555');

set local role authenticated;
set local request.jwt.claim.sub to '11111111-1111-1111-1111-111111111111';
set local request.jwt.claims to '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select results_eq(
  $$
    select transfers -> 0 -> 'debtor', transfers -> 0 -> 'creditor'
      from public.list_closed_month_history('aaaaaaaa-0000-0000-0000-000000000001')
      where month = '2025-10-01'
  $$,
  $$
    values (
      '{"member_id": "a0000000-0000-0000-0000-000000000002", "first_name": null, "is_me": false}'::jsonb,
      '{"member_id": "a0000000-0000-0000-0000-000000000005", "first_name": null, "is_me": false}'::jsonb
    )
  $$,
  'a deleted account has no first name left, whether it owed or was owed'
);

select results_eq(
  $$
    select net_cents, trip_count, jsonb_array_length(transfers)
      from public.list_closed_month_history('aaaaaaaa-0000-0000-0000-000000000001')
      where month in ('2025-11-01', '2025-09-01')
  $$,
  $$ values (200, 2, 3), (400, 1, 1) $$,
  'but their transfers stay, and no amount changes'
);

-- ---------------------------------------------------------------------------
-- Privileges
-- ---------------------------------------------------------------------------
select is(
  has_function_privilege('authenticated', 'public.list_closed_month_history(uuid)', 'execute'),
  true,
  'a signed-in user may read the history of a group'
);

select is(
  (select prosecdef from pg_proc where oid = 'public.list_closed_month_history(uuid)'::regprocedure),
  false,
  'the function reads with the rights of the caller'
);

set local role anon;

select throws_ok(
  $$ select * from public.list_closed_month_history('aaaaaaaa-0000-0000-0000-000000000001') $$,
  '42501', 'permission denied for function list_closed_month_history',
  'an anonymous client reads nothing'
);

select * from finish();
rollback;
