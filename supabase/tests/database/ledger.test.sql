-- Ledger rules: append-only, closed months locked, reversals and adjustments,
-- and balances computed from the ledger that cancel out within a month.
-- Runs as the table owner (row level security bypassed) to test the rules alone.
begin;
create extension if not exists pgtap with schema extensions;

select plan(30);

-- Fixtures: group A (Alice, Bob, Chloé), group B (David, Frank).
insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'alice@exemple.fr'),
  ('22222222-2222-2222-2222-222222222222', 'bob@exemple.fr'),
  ('33333333-3333-3333-3333-333333333333', 'chloe@exemple.fr'),
  ('44444444-4444-4444-4444-444444444444', 'david@exemple.fr'),
  ('66666666-6666-6666-6666-666666666666', 'frank@exemple.fr');

insert into carpool_group (cpg_id, cpg_name) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'Groupe A'),
  ('bbbbbbbb-0000-0000-0000-000000000001', 'Groupe B');

insert into member (mbr_id, mbr_group_id, mbr_user_id, mbr_role) values
  ('a0000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'ADMIN'),
  ('a0000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'MEMBER'),
  ('a0000000-0000-0000-0000-000000000003', 'aaaaaaaa-0000-0000-0000-000000000001', '33333333-3333-3333-3333-333333333333', 'MEMBER'),
  ('b0000000-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000001', '44444444-4444-4444-4444-444444444444', 'ADMIN'),
  ('b0000000-0000-0000-0000-000000000002', 'bbbbbbbb-0000-0000-0000-000000000001', '66666666-6666-6666-6666-666666666666', 'MEMBER');

-- October 2026 for group A, shares from splitTripCost (each passenger pays the
-- rounded-up share, the driver absorbs the gap and books no entry for himself):
-- trip 1: 8,00 € for 3, Alice drives: Bob 267, Chloé 267 (Alice 266);
-- trip 2: 5,00 € for 2, Bob drives: Chloé 250 (Bob 250);
-- trip 3: 10,00 € for 3, Chloé drives: Alice 334, Bob 334 (Chloé 332).
select lives_ok(
  $$
    insert into ledger_entry (lge_group_id, lge_debtor_id, lge_creditor_id, lge_amount_cents, lge_kind, lge_origin_id, lge_month) values
      ('aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001', 267, 'TRIP_SHARE', 'c0000000-0000-0000-0000-000000000001', '2026-10-01'),
      ('aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000001', 267, 'TRIP_SHARE', 'c0000000-0000-0000-0000-000000000001', '2026-10-01'),
      ('aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000002', 250, 'TRIP_SHARE', 'c0000000-0000-0000-0000-000000000002', '2026-10-01'),
      ('aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000003', 334, 'TRIP_SHARE', 'c0000000-0000-0000-0000-000000000003', '2026-10-01'),
      ('aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000003', 334, 'TRIP_SHARE', 'c0000000-0000-0000-0000-000000000003', '2026-10-01')
  $$,
  'trip shares are booked in an open month'
);

-- Balances of the month, computed from the ledger.
select results_eq(
  $$
    select mmb_member_id, mmb_net_cents from member_month_balance
    where mmb_group_id = 'aaaaaaaa-0000-0000-0000-000000000001' and mmb_month = '2026-10-01'
    order by mmb_member_id
  $$,
  $$
    values
      ('a0000000-0000-0000-0000-000000000001'::uuid, 200::bigint),
      ('a0000000-0000-0000-0000-000000000002'::uuid, -351::bigint),
      ('a0000000-0000-0000-0000-000000000003'::uuid, 151::bigint)
  $$,
  'each member net balance of the month is computed from the ledger'
);

select is(
  (select sum(mmb_net_cents)::bigint from member_month_balance
   where mmb_group_id = 'aaaaaaaa-0000-0000-0000-000000000001' and mmb_month = '2026-10-01'),
  0::bigint,
  'the net balances of a month sum to exactly 0'
);

-- Closing locks the month.
select lives_ok(
  $$ insert into month_closing (mcl_group_id, mcl_month) values ('aaaaaaaa-0000-0000-0000-000000000001', '2026-10-01') $$,
  'a month can be closed'
);

select throws_ok(
  $$ insert into month_closing (mcl_group_id, mcl_month) values ('aaaaaaaa-0000-0000-0000-000000000001', '2026-10-01') $$,
  '23505', null,
  'a month is closed only once (idempotent closing)'
);

select throws_ok(
  $$
    insert into ledger_entry (lge_group_id, lge_debtor_id, lge_creditor_id, lge_amount_cents, lge_kind, lge_origin_id, lge_month)
    values ('aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001', 100, 'TRIP_SHARE', 'c0000000-0000-0000-0000-000000000004', '2026-10-01')
  $$,
  'P0001', 'MONTH_CLOSED',
  'no entry can be booked in a closed month'
);

select lives_ok(
  $$
    insert into ledger_entry (lge_group_id, lge_debtor_id, lge_creditor_id, lge_amount_cents, lge_kind, lge_origin_id, lge_month)
    values ('bbbbbbbb-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000001', 150, 'TRIP_SHARE', 'c0000000-0000-0000-0000-000000000005', '2026-10-01')
  $$,
  'closing a month for one group leaves the other groups open'
);

-- Append-only, even for the table owner.
select throws_ok(
  $$ update ledger_entry set lge_amount_cents = 1 where lge_group_id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  'P0001', 'APPEND_ONLY',
  'a ledger entry is never updated'
);

select throws_ok(
  $$ delete from ledger_entry where lge_group_id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  'P0001', 'APPEND_ONLY',
  'a ledger entry is never deleted'
);

select throws_ok(
  $$ truncate ledger_entry $$,
  'P0001', 'APPEND_ONLY',
  'the ledger is never truncated'
);

select throws_ok(
  $$ update month_closing set mcl_closed_at = now() $$,
  'P0001', 'APPEND_ONLY',
  'a closing is never updated'
);

select throws_ok(
  $$ delete from month_closing $$,
  'P0001', 'APPEND_ONLY',
  'a closed month is never reopened'
);

-- Transfers reference closings: without cascade, Postgres refuses before the trigger runs.
select throws_ok(
  $$ truncate month_closing cascade $$,
  'P0001', 'APPEND_ONLY',
  'closings are never truncated'
);

-- The server role has no update or delete right on the ledger either.
set local role service_role;

select throws_ok(
  $$ update ledger_entry set lge_amount_cents = 1 $$,
  '42501', null,
  'the server role cannot update the ledger'
);

select throws_ok(
  $$ delete from ledger_entry $$,
  '42501', null,
  'the server role cannot delete from the ledger'
);

select throws_ok(
  $$ delete from month_closing $$,
  '42501', null,
  'the server role cannot reopen a month'
);

reset role;

-- A correction in an open month is a reversing entry.
insert into ledger_entry (lge_id, lge_group_id, lge_debtor_id, lge_creditor_id, lge_amount_cents, lge_kind, lge_origin_id, lge_month)
values ('e0000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001', 400, 'TRIP_SHARE', 'c0000000-0000-0000-0000-000000000006', '2026-11-01');

select throws_ok(
  $$
    insert into ledger_entry (lge_group_id, lge_debtor_id, lge_creditor_id, lge_amount_cents, lge_kind, lge_reversed_id, lge_month)
    values ('aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001', 400, 'REVERSAL', 'e0000000-0000-0000-0000-000000000001', '2026-11-01')
  $$,
  'P0001', 'INVALID_REVERSAL',
  'a reversal swaps debtor and creditor'
);

select throws_ok(
  $$
    insert into ledger_entry (lge_group_id, lge_debtor_id, lge_creditor_id, lge_amount_cents, lge_kind, lge_reversed_id, lge_month)
    values ('aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', 399, 'REVERSAL', 'e0000000-0000-0000-0000-000000000001', '2026-11-01')
  $$,
  'P0001', 'INVALID_REVERSAL',
  'a reversal has the same amount as the entry it reverses'
);

select lives_ok(
  $$
    insert into ledger_entry (lge_id, lge_group_id, lge_debtor_id, lge_creditor_id, lge_amount_cents, lge_kind, lge_reversed_id, lge_month, lge_reason)
    values ('e0000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', 400, 'REVERSAL', 'e0000000-0000-0000-0000-000000000001', '2026-11-01', 'trajet annulé')
  $$,
  'an entry of an open month is corrected by its exact inverse'
);

select throws_ok(
  $$
    insert into ledger_entry (lge_group_id, lge_debtor_id, lge_creditor_id, lge_amount_cents, lge_kind, lge_reversed_id, lge_month)
    values ('aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', 400, 'REVERSAL', 'e0000000-0000-0000-0000-000000000001', '2026-11-01')
  $$,
  '23505', null,
  'an entry is reversed only once'
);

select is(
  (select count(*)::int from member_month_balance
   where mmb_group_id = 'aaaaaaaa-0000-0000-0000-000000000001' and mmb_month = '2026-11-01' and mmb_net_cents <> 0),
  0,
  'a reversed entry leaves the balances unchanged'
);

-- A correction of a closed month is an adjustment booked in the current month.
select throws_ok(
  $$
    insert into ledger_entry (lge_group_id, lge_debtor_id, lge_creditor_id, lge_amount_cents, lge_kind, lge_month, lge_concerned_month, lge_reason)
    values ('aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', 267, 'ADJUSTMENT', '2026-11-01', '2026-10-01', 'Bob était absent le 14')
  $$,
  'P0001', 'INVALID_ADJUSTMENT',
  'an adjustment is booked in the current month only'
);

select throws_ok(
  format(
    $$
      insert into ledger_entry (lge_group_id, lge_debtor_id, lge_creditor_id, lge_amount_cents, lge_kind, lge_month, lge_concerned_month, lge_reason)
      values ('aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', 267, 'ADJUSTMENT', %L, '2026-11-01', 'Bob était absent le 14')
    $$,
    date_trunc('month', now() at time zone 'Europe/Paris')::date
  ),
  'P0001', 'INVALID_ADJUSTMENT',
  'an adjustment corrects a closed month only'
);

select throws_ok(
  format(
    $$
      insert into ledger_entry (lge_group_id, lge_debtor_id, lge_creditor_id, lge_amount_cents, lge_kind, lge_month, lge_concerned_month)
      values ('aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', 267, 'ADJUSTMENT', %L, '2026-10-01')
    $$,
    date_trunc('month', now() at time zone 'Europe/Paris')::date
  ),
  '23514', null,
  'an adjustment gives its reason'
);

select lives_ok(
  format(
    $$
      insert into ledger_entry (lge_group_id, lge_debtor_id, lge_creditor_id, lge_amount_cents, lge_kind, lge_month, lge_concerned_month, lge_reason)
      values ('aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', 267, 'ADJUSTMENT', %L, '2026-10-01', 'Bob était absent le 14')
    $$,
    date_trunc('month', now() at time zone 'Europe/Paris')::date
  ),
  'a closed month is corrected by an adjustment in the current month, with its reason'
);

select is(
  (select sum(mmb_net_cents)::bigint from member_month_balance
   where mmb_group_id = 'aaaaaaaa-0000-0000-0000-000000000001' and mmb_month = '2026-10-01'),
  0::bigint,
  'the adjustment leaves the closed month untouched'
);

-- Every entry keeps the group consistent.
select throws_ok(
  $$
    insert into ledger_entry (lge_group_id, lge_debtor_id, lge_creditor_id, lge_amount_cents, lge_kind, lge_origin_id, lge_month)
    values ('aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000002', 100, 'TRIP_SHARE', 'c0000000-0000-0000-0000-000000000007', '2026-11-01')
  $$,
  '23514', null,
  'debtor and creditor are two different members'
);

select throws_ok(
  $$
    insert into ledger_entry (lge_group_id, lge_debtor_id, lge_creditor_id, lge_amount_cents, lge_kind, lge_origin_id, lge_month)
    values ('aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001', 0, 'TRIP_SHARE', 'c0000000-0000-0000-0000-000000000007', '2026-11-01')
  $$,
  '23514', null,
  'an amount is a strictly positive number of cents'
);

select throws_ok(
  $$
    insert into ledger_entry (lge_group_id, lge_debtor_id, lge_creditor_id, lge_amount_cents, lge_kind, lge_origin_id, lge_month)
    values ('aaaaaaaa-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 100, 'TRIP_SHARE', 'c0000000-0000-0000-0000-000000000007', '2026-11-01')
  $$,
  '23503', null,
  'a member of another group cannot appear in an entry'
);

select is(
  (select sum(mbb_net_cents)::bigint from member_balance where mbb_group_id = 'aaaaaaaa-0000-0000-0000-000000000001'),
  0::bigint,
  'the overall balances of a group sum to exactly 0'
);

select * from finish();
rollback;
