begin;
create extension if not exists pgtap with schema extensions;

select plan(63);

-- A zone where it is between 6:00 and 18:00 whenever the tests run: midnight of
-- its today is always past there, and 23:30 never yet.
select set_config(
  'test.daytime_zone',
  case when extract(hour from now() at time zone 'UTC') between 6 and 17 then 'UTC' else 'Etc/GMT-12' end,
  true
);
select set_config('test.today', (now() at time zone current_setting('test.daytime_zone'))::date::text, true);
select set_config('test.month', date_trunc('month', current_setting('test.today')::timestamp)::date::text, true);
select set_config('test.last_month', (current_setting('test.month')::date - interval '1 month')::date::text, true);
select set_config('test.old_day', (current_setting('test.today')::date - 40)::text, true);
select set_config('test.old_month', date_trunc('month', current_setting('test.old_day')::timestamp)::date::text, true);

-- ---------------------------------------------------------------------------
-- Fixtures, inserted as the table owner
-- ---------------------------------------------------------------------------

-- Alice deletes her account. Emma signed in once, and has neither a name nor a group.
insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'alice@exemple.fr'),
  ('22222222-2222-2222-2222-222222222222', 'bob@exemple.fr'),
  ('33333333-3333-3333-3333-333333333333', 'chloe@exemple.fr'),
  ('44444444-4444-4444-4444-444444444444', 'david@exemple.fr'),
  ('55555555-5555-5555-5555-555555555555', 'emma@exemple.fr'),
  ('66666666-6666-6666-6666-666666666666', 'farid@exemple.fr');

insert into profile (prf_user_id, prf_first_name) values
  ('11111111-1111-1111-1111-111111111111', 'Alice'),
  ('22222222-2222-2222-2222-222222222222', 'Bob'),
  ('33333333-3333-3333-3333-333333333333', 'Chloé'),
  ('44444444-4444-4444-4444-444444444444', 'David'),
  ('66666666-6666-6666-6666-666666666666', 'Farid');

-- What only the person themself has: erased with the account. Bob's must stay.
insert into typical_day (tpd_user_id, tpd_weekday, tpd_status) values
  ('11111111-1111-1111-1111-111111111111', 1, 'DRIVER'),
  ('22222222-2222-2222-2222-222222222222', 1, 'PASSENGER');
insert into day_plan (dpl_user_id, dpl_date, dpl_status)
  select u.id, date_trunc('week', current_setting('test.today')::timestamp)::date + 7, 'REMOTE'
    from auth.users u
    where u.id in ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222');
insert into private.join_attempt (jat_user_id, jat_device_id, jat_succeeded) values
  ('11111111-1111-1111-1111-111111111111', 'dddddddd-0000-0000-0000-000000000001', false),
  ('22222222-2222-2222-2222-222222222222', 'dddddddd-0000-0000-0000-000000000002', false);
insert into auth.sessions (id, user_id) values
  ('5e000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111'),
  ('5e000000-0000-0000-0000-000000000002', '22222222-2222-2222-2222-222222222222');

-- The second entry is written about Alice by someone else, as an administrator would.
insert into auth.audit_log_entries (instance_id, id, payload, created_at) values
  ('00000000-0000-0000-0000-000000000000', 'ad000000-0000-0000-0000-000000000001',
    '{"action":"login","actor_id":"11111111-1111-1111-1111-111111111111","actor_username":"alice@exemple.fr"}', now()),
  ('00000000-0000-0000-0000-000000000000', 'ad000000-0000-0000-0000-000000000002',
    '{"action":"user_modified","actor_id":"00000000-0000-0000-0000-000000000000","traits":{"user_id":"11111111-1111-1111-1111-111111111111","user_email":"alice@exemple.fr"}}', now()),
  ('00000000-0000-0000-0000-000000000000', 'ad000000-0000-0000-0000-000000000003',
    '{"action":"login","actor_id":"22222222-2222-2222-2222-222222222222","actor_username":"bob@exemple.fr"}', now());

insert into organization (org_id, org_name) values
  ('0e000000-0000-0000-0000-000000000001', 'Entreprise');

-- A: Alice is the only admin.     B: Bob is an admin too.
-- C: Alice is alone, but Farid, who left, has an account.
-- D: nobody but Alice has one.    E: Alice left, and owes nothing.
-- G: nobody has an account any more.
-- F, H and I: Alice left, and leaves one thing in each, a trip in F, a transfer in H and an
-- open balance in I.
insert into carpool_group (cpg_id, cpg_name, cpg_time_zone, cpg_created_at, cpg_organization_id)
  select g.id::uuid, g.name, current_setting('test.daytime_zone'), now() - interval '3 months',
      g.organization_id::uuid
    from (
      values
        ('aaaaaaaa-0000-0000-0000-000000000001', 'Groupe A', null),
        ('bbbbbbbb-0000-0000-0000-000000000001', 'Groupe B', null),
        ('cccccccc-0000-0000-0000-000000000001', 'Groupe C', null),
        ('dddddddd-0000-0000-0000-000000000001', 'Groupe D', '0e000000-0000-0000-0000-000000000001'),
        ('eeeeeeee-0000-0000-0000-000000000001', 'Groupe E', null),
        ('ffffffff-0000-0000-0000-000000000001', 'Groupe F', null),
        ('99999999-0000-0000-0000-000000000001', 'Groupe G', null),
        ('88888888-0000-0000-0000-000000000001', 'Groupe H', null),
        ('77777777-0000-0000-0000-000000000001', 'Groupe I', null)
    ) as g (id, name, organization_id);

-- In A, the two who joined first cannot take over: one left, the other left and has no
-- account any more. Chloé comes next, before Bob.
insert into member (mbr_id, mbr_group_id, mbr_user_id, mbr_role, mbr_joined_at, mbr_left_at) values
  ('a0000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'ADMIN', now() - interval '80 days', null),
  ('a0000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'MEMBER', now() - interval '60 days', null),
  ('a0000000-0000-0000-0000-000000000003', 'aaaaaaaa-0000-0000-0000-000000000001', '33333333-3333-3333-3333-333333333333', 'MEMBER', now() - interval '70 days', null),
  ('a0000000-0000-0000-0000-000000000004', 'aaaaaaaa-0000-0000-0000-000000000001', '44444444-4444-4444-4444-444444444444', 'ADMIN', now() - interval '85 days', now() - interval '30 days'),
  ('a0000000-0000-0000-0000-000000000005', 'aaaaaaaa-0000-0000-0000-000000000001', null, 'MEMBER', now() - interval '86 days', now() - interval '20 days'),
  ('b0000000-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'ADMIN', now() - interval '80 days', null),
  ('b0000000-0000-0000-0000-000000000002', 'bbbbbbbb-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'ADMIN', now() - interval '60 days', null),
  ('b0000000-0000-0000-0000-000000000003', 'bbbbbbbb-0000-0000-0000-000000000001', '33333333-3333-3333-3333-333333333333', 'MEMBER', now() - interval '70 days', null),
  ('c0000000-0000-0000-0000-000000000001', 'cccccccc-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'ADMIN', now() - interval '80 days', null),
  ('c0000000-0000-0000-0000-000000000002', 'cccccccc-0000-0000-0000-000000000001', '66666666-6666-6666-6666-666666666666', 'MEMBER', now() - interval '70 days', now() - interval '10 days'),
  ('d0000000-0000-0000-0000-000000000001', 'dddddddd-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'MEMBER', now() - interval '80 days', now() - interval '60 days'),
  ('d0000000-0000-0000-0000-000000000002', 'dddddddd-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'ADMIN', now() - interval '50 days', null),
  ('d0000000-0000-0000-0000-000000000003', 'dddddddd-0000-0000-0000-000000000001', null, 'MEMBER', now() - interval '80 days', now() - interval '20 days'),
  ('e0000000-0000-0000-0000-000000000001', 'eeeeeeee-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'MEMBER', now() - interval '80 days', now() - interval '10 days'),
  ('e0000000-0000-0000-0000-000000000002', 'eeeeeeee-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'ADMIN', now() - interval '80 days', null),
  ('f1000000-0000-0000-0000-000000000001', 'ffffffff-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'MEMBER', now() - interval '80 days', now() - interval '2 hours'),
  ('f1000000-0000-0000-0000-000000000002', 'ffffffff-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'ADMIN', now() - interval '80 days', null),
  ('90000000-0000-0000-0000-000000000001', '99999999-0000-0000-0000-000000000001', null, 'ADMIN', now() - interval '80 days', now() - interval '20 days'),
  ('90000000-0000-0000-0000-000000000002', '99999999-0000-0000-0000-000000000001', null, 'MEMBER', now() - interval '80 days', now() - interval '20 days'),
  ('80000000-0000-0000-0000-000000000001', '88888888-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'MEMBER', now() - interval '80 days', now() - interval '2 hours'),
  ('80000000-0000-0000-0000-000000000002', '88888888-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'ADMIN', now() - interval '80 days', null),
  ('70000000-0000-0000-0000-000000000001', '77777777-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'MEMBER', now() - interval '80 days', now() - interval '2 hours'),
  ('70000000-0000-0000-0000-000000000002', '77777777-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'ADMIN', now() - interval '80 days', null);

insert into invitation_code (icd_group_id, icd_code, icd_created_by, icd_expires_at) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'AAAA2222', 'a0000000-0000-0000-0000-000000000001', now() + interval '7 days'),
  ('cccccccc-0000-0000-0000-000000000001', 'CCCC2222', 'c0000000-0000-0000-0000-000000000001', now() + interval '7 days'),
  ('dddddddd-0000-0000-0000-000000000001', 'DDDD2222', 'd0000000-0000-0000-0000-000000000002', now() + interval '7 days');

-- A, driven by Alice: 1 and 2 are to come, 3 left without being validated, 4 left
-- empty, 5 can no longer be validated (its month is closed, and it is too old), 7 is
-- validated.
-- A, driven by others: 8 is to come, 9 left without being validated, 10 is validated, 11
-- was cancelled.
-- 6 is in B, as old as 5, but its month is still open. 12 is in F, whose month is closed,
-- and recent enough to be validated late. 13 is in D.
insert into trip (trp_id, trp_group_id, trp_driver_id, trp_date, trp_price_cents, trp_seats, trp_departure_time, trp_return_time, trp_cancelled_at, trp_validated_at) values
  ('f0000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', current_setting('test.today')::date + 2, 800, 3, '08:00', '18:00', null, null),
  ('f0000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', current_setting('test.today')::date + 40, 800, 3, '08:00', '18:00', null, null),
  ('f0000000-0000-0000-0000-000000000003', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', current_setting('test.today')::date, 800, 3, '00:00', '23:30', null, null),
  ('f0000000-0000-0000-0000-000000000004', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', current_setting('test.today')::date - 4, 800, 3, '08:00', '18:00', null, null),
  ('f0000000-0000-0000-0000-000000000005', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', current_setting('test.old_day')::date, 800, 3, '08:00', '18:00', null, null),
  ('f0000000-0000-0000-0000-000000000006', 'bbbbbbbb-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000001', current_setting('test.old_day')::date - 1, 800, 3, '08:00', '18:00', null, null),
  ('f0000000-0000-0000-0000-000000000007', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', current_setting('test.today')::date - 2, 800, 3, '08:00', '18:00', null, now()),
  ('f0000000-0000-0000-0000-000000000008', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', current_setting('test.today')::date + 3, 800, 3, '08:00', '18:00', null, null),
  ('f0000000-0000-0000-0000-000000000009', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', current_setting('test.today')::date - 1, 800, 3, '08:00', '18:00', null, null),
  ('f0000000-0000-0000-0000-000000000010', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000003', current_setting('test.today')::date - 3, 800, 3, '08:00', '18:00', null, now()),
  ('f0000000-0000-0000-0000-000000000011', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', current_setting('test.today')::date + 4, 800, 3, '08:00', '18:00', now() - interval '1 day', null),
  ('f0000000-0000-0000-0000-000000000012', 'ffffffff-0000-0000-0000-000000000001', 'f1000000-0000-0000-0000-000000000001', current_setting('test.month')::date - 1, 800, 3, '08:00', '18:00', null, null),
  ('f0000000-0000-0000-0000-000000000013', 'dddddddd-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000002', current_setting('test.today')::date - 30, 800, 3, '08:00', '18:00', null, now());

insert into trip_member (tmb_trip_id, tmb_group_id, tmb_member_id) values
  ('f0000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002'),
  ('f0000000-0000-0000-0000-000000000003', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002'),
  ('f0000000-0000-0000-0000-000000000005', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002'),
  ('f0000000-0000-0000-0000-000000000006', 'bbbbbbbb-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000002'),
  ('f0000000-0000-0000-0000-000000000007', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002'),
  ('f0000000-0000-0000-0000-000000000008', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001'),
  ('f0000000-0000-0000-0000-000000000008', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000003'),
  ('f0000000-0000-0000-0000-000000000009', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001'),
  ('f0000000-0000-0000-0000-000000000009', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000003'),
  ('f0000000-0000-0000-0000-000000000010', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001'),
  ('f0000000-0000-0000-0000-000000000011', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001'),
  ('f0000000-0000-0000-0000-000000000012', 'ffffffff-0000-0000-0000-000000000001', 'f1000000-0000-0000-0000-000000000002'),
  ('f0000000-0000-0000-0000-000000000013', 'dddddddd-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000003');

-- Alice's open balance: 267 - 100 in A, 80 - 80 - 50 in D, where an entry is reversed, and
-- -40 in I. Entry 7 does not count, its month is closed below; nor does the payment, 8.
insert into ledger_entry (lge_id, lge_group_id, lge_debtor_id, lge_creditor_id, lge_amount_cents, lge_kind, lge_origin_id, lge_reversed_id, lge_month) values
  ('1e000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001', 267, 'TRIP_SHARE', gen_random_uuid(), null, current_setting('test.month')::date),
  ('1e000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000003', 100, 'TRIP_SHARE', gen_random_uuid(), null, current_setting('test.month')::date),
  ('1e000000-0000-0000-0000-000000000003', 'dddddddd-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000003', 'd0000000-0000-0000-0000-000000000002', 80, 'TRIP_SHARE', gen_random_uuid(), null, current_setting('test.month')::date),
  ('1e000000-0000-0000-0000-000000000004', 'dddddddd-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000002', 'd0000000-0000-0000-0000-000000000003', 80, 'REVERSAL', null, '1e000000-0000-0000-0000-000000000003', current_setting('test.month')::date),
  ('1e000000-0000-0000-0000-000000000005', 'dddddddd-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000002', 'd0000000-0000-0000-0000-000000000003', 50, 'TRIP_SHARE', gen_random_uuid(), null, current_setting('test.month')::date),
  ('1e000000-0000-0000-0000-000000000006', '99999999-0000-0000-0000-000000000001', '90000000-0000-0000-0000-000000000001', '90000000-0000-0000-0000-000000000002', 60, 'TRIP_SHARE', gen_random_uuid(), null, current_setting('test.month')::date),
  ('1e000000-0000-0000-0000-000000000007', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001', 45, 'TRIP_SHARE', gen_random_uuid(), null, current_setting('test.old_month')::date),
  ('1e000000-0000-0000-0000-000000000009', '77777777-0000-0000-0000-000000000001', '70000000-0000-0000-0000-000000000001', '70000000-0000-0000-0000-000000000002', 40, 'TRIP_SHARE', gen_random_uuid(), null, current_setting('test.month')::date);
-- Alice confirmed transfer 4 below: its payment is booked in her name.
insert into ledger_entry (lge_id, lge_group_id, lge_debtor_id, lge_creditor_id, lge_amount_cents, lge_kind, lge_origin_id, lge_author_id, lge_month) values
  ('1e000000-0000-0000-0000-000000000008', 'aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', 250, 'PAYMENT', 'e1000000-0000-0000-0000-000000000004', 'a0000000-0000-0000-0000-000000000001', current_setting('test.month')::date);

insert into month_closing (mcl_group_id, mcl_month) values
  ('aaaaaaaa-0000-0000-0000-000000000001', current_setting('test.old_month')::date),
  ('dddddddd-0000-0000-0000-000000000001', current_setting('test.old_month')::date),
  ('ffffffff-0000-0000-0000-000000000001', current_setting('test.last_month')::date),
  ('99999999-0000-0000-0000-000000000001', current_setting('test.old_month')::date),
  ('88888888-0000-0000-0000-000000000001', current_setting('test.last_month')::date);

-- 8 was confirmed without having been declared, as cash is: Alice does not owe it any more.
insert into transfer (trf_id, trf_group_id, trf_month, trf_debtor_id, trf_creditor_id, trf_amount_cents, trf_declared_at, trf_confirmed_at) values
  ('e1000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', current_setting('test.old_month')::date, 'a0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', 500, null, null),
  ('e1000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000001', current_setting('test.old_month')::date, 'a0000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000001', 300, null, null),
  ('e1000000-0000-0000-0000-000000000003', 'aaaaaaaa-0000-0000-0000-000000000001', current_setting('test.old_month')::date, 'a0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000003', 200, now(), null),
  ('e1000000-0000-0000-0000-000000000004', 'aaaaaaaa-0000-0000-0000-000000000001', current_setting('test.old_month')::date, 'a0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001', 250, now(), now()),
  ('e1000000-0000-0000-0000-000000000005', 'dddddddd-0000-0000-0000-000000000001', current_setting('test.old_month')::date, 'd0000000-0000-0000-0000-000000000002', 'd0000000-0000-0000-0000-000000000003', 400, null, null),
  ('e1000000-0000-0000-0000-000000000006', '88888888-0000-0000-0000-000000000001', current_setting('test.last_month')::date, '80000000-0000-0000-0000-000000000002', '80000000-0000-0000-0000-000000000001', 120, now(), null),
  ('e1000000-0000-0000-0000-000000000007', '99999999-0000-0000-0000-000000000001', current_setting('test.old_month')::date, '90000000-0000-0000-0000-000000000001', '90000000-0000-0000-0000-000000000002', 60, null, null),
  ('e1000000-0000-0000-0000-000000000008', 'aaaaaaaa-0000-0000-0000-000000000001', current_setting('test.old_month')::date, 'a0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000004', 90, null, now());

-- Read as the table owner: how many rows a group has left, table by table.
create temporary view group_row as
  select g.group_id, g.table_name, count(*)::integer as row_count
    from (
      select cpg_id as group_id, 'CARPOOL_GROUP' as table_name from carpool_group
      union all select mbr_group_id, 'MEMBER' from member
      union all select icd_group_id, 'INVITATION_CODE' from invitation_code
      union all select trp_group_id, 'TRIP' from trip
      union all select tmb_group_id, 'TRIP_MEMBER' from trip_member
      union all select lge_group_id, 'LEDGER_ENTRY' from ledger_entry
      union all select mcl_group_id, 'MONTH_CLOSING' from month_closing
      union all select trf_group_id, 'TRANSFER' from transfer
    ) g
    group by g.group_id, g.table_name;

-- What must come out of the deletion exactly as it was: every amount outside D.
create temporary table ledger_before as
  select * from ledger_entry where lge_group_id <> 'dddddddd-0000-0000-0000-000000000001';
create temporary table transfer_before as
  select * from transfer where trf_group_id <> 'dddddddd-0000-0000-0000-000000000001';
create temporary table closing_before as
  select * from month_closing where mcl_group_id <> 'dddddddd-0000-0000-0000-000000000001';

-- ---------------------------------------------------------------------------
-- Privileges
-- ---------------------------------------------------------------------------
select ok(
  not has_function_privilege('anon', 'public.preview_account_deletion()', 'execute'),
  'a visitor cannot read what an account leaves'
);
select ok(
  not has_function_privilege('anon', 'public.delete_my_account()', 'execute'),
  'a visitor cannot delete an account'
);
select ok(
  not has_function_privilege('authenticated', 'private.delete_account(uuid)', 'execute'),
  'a signed-in user cannot delete the account of their choice'
);
select ok(
  not has_function_privilege('authenticated', 'private.erase_group(uuid)', 'execute'),
  'a signed-in user cannot erase a group'
);
select ok(
  not has_function_privilege('authenticated', 'private.list_trips_to_release(uuid)', 'execute')
    and not has_function_privilege('authenticated', 'private.find_successor(uuid, uuid)', 'execute')
    and not has_function_privilege('authenticated', 'private.is_group_abandoned(uuid)', 'execute'),
  'a signed-in user cannot read what another account would leave'
);

-- ---------------------------------------------------------------------------
-- Without a session
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claim.sub to '';
set local request.jwt.claims to '';

select throws_ok(
  $$ select * from public.preview_account_deletion() $$,
  'P0001', 'NOT_AUTHENTICATED',
  'the summary needs a session'
);
select throws_ok(
  $$ select public.delete_my_account() $$,
  'P0001', 'NOT_AUTHENTICATED',
  'deleting an account needs a session'
);

-- ---------------------------------------------------------------------------
-- What the person is told
-- ---------------------------------------------------------------------------
set local request.jwt.claim.sub to '11111111-1111-1111-1111-111111111111';
set local request.jwt.claims to '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select results_eq(
  $$
    select group_name, upcoming_trip_count, freed_seat_count, past_trip_count, is_group_erased
      from public.preview_account_deletion()
  $$,
  $$
    values
      ('Groupe A', 2, 1, 1, false),
      ('Groupe B', 0, 0, 1, false),
      ('Groupe C', 0, 0, 0, false),
      ('Groupe D', 0, 0, 0, true),
      ('Groupe F', 0, 0, 1, false),
      ('Groupe H', 0, 0, 0, false),
      ('Groupe I', 0, 0, 0, false)
  $$,
  'the summary counts the trips the deletion settles, in the groups the person leaves something in'
);
select results_eq(
  $$
    select group_name, open_balance_cents, owed_cents, due_cents
      from public.preview_account_deletion()
  $$,
  $$
    values
      ('Groupe A', 167, 500, 300),
      ('Groupe B', 0, 0, 0),
      ('Groupe C', 0, 0, 0),
      ('Groupe D', -50, 400, 0),
      ('Groupe F', 0, 0, 0),
      ('Groupe H', 0, 0, 120),
      ('Groupe I', -40, 0, 0)
  $$,
  'the summary gives the open balance, what is not declared paid and what is not confirmed'
);
select results_eq(
  $$
    select group_name, successor_id, successor_first_name from public.preview_account_deletion()
  $$,
  $$
    values
      ('Groupe A', 'a0000000-0000-0000-0000-000000000003'::uuid, 'Chloé'),
      ('Groupe B', null, null),
      ('Groupe C', null, null),
      ('Groupe D', null, null),
      ('Groupe F', null, null),
      ('Groupe H', null, null),
      ('Groupe I', null, null)
  $$,
  'the summary names the longest-standing member who takes over, only where nobody else can'
);

set local request.jwt.claim.sub to '22222222-2222-2222-2222-222222222222';
set local request.jwt.claims to '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';

select results_eq(
  $$
    select group_name, upcoming_trip_count, freed_seat_count, past_trip_count, open_balance_cents,
        owed_cents, due_cents, successor_id, is_group_erased
      from public.preview_account_deletion()
      where group_name = 'Groupe A'
  $$,
  $$ values ('Groupe A', 1, 1, 1, -267, 0, 500, null::uuid, false) $$,
  'a member who is not an admin has no successor, and reads their own amounts'
);

-- ---------------------------------------------------------------------------
-- The deletion
-- ---------------------------------------------------------------------------
set local request.jwt.claim.sub to '11111111-1111-1111-1111-111111111111';
set local request.jwt.claims to '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select lives_ok(
  $$ select public.delete_my_account() $$,
  'an account is deleted whatever it leaves: balance, transfers, trips and groups to run'
);

reset role;

select results_eq(
  $$
    select left(u.id::text, 1) from auth.users u
      where u.email like '%@exemple.fr'
      order by u.id
  $$,
  $$ values ('2'), ('3'), ('4'), ('5'), ('6') $$,
  'the account is gone, and no other is'
);
select results_eq(
  $$
    select 'attempt', left(jat_user_id::text, 1) from private.join_attempt
      where jat_device_id in ('dddddddd-0000-0000-0000-000000000001', 'dddddddd-0000-0000-0000-000000000002')
    union all select 'day', left(dpl_user_id::text, 1) from day_plan
      where dpl_user_id in ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222')
    union all select 'profile', left(prf_user_id::text, 1) from profile
      where prf_user_id in ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222')
    union all select 'session', left(user_id::text, 1) from auth.sessions
      where id in ('5e000000-0000-0000-0000-000000000001', '5e000000-0000-0000-0000-000000000002')
    union all select 'week', left(tpd_user_id::text, 1) from typical_day
      where tpd_user_id in ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222')
    order by 1, 2
  $$,
  $$ values ('attempt', '2'), ('day', '2'), ('profile', '2'), ('session', '2'), ('week', '2') $$,
  'the name, the week, the planned days, the attempts and the sessions go along, those of others stay'
);
select results_eq(
  $$
    select right(id::text, 1) from auth.audit_log_entries
      where id in (
        'ad000000-0000-0000-0000-000000000001', 'ad000000-0000-0000-0000-000000000002',
        'ad000000-0000-0000-0000-000000000003'
      )
  $$,
  $$ values ('3') $$,
  'the sign-in log keeps nothing about the person, whether they acted or not'
);

select results_eq(
  $$
    select right(trp_id::text, 2) from trip
      where trp_id::text like 'f0000000-%' and trp_cancelled_at is not null
      order by trp_id
  $$,
  $$ values ('01'), ('02'), ('03'), ('06'), ('11'), ('12') $$,
  'the trips they drove are cancelled when they are to come or can still be validated, no other is'
);
select ok(
  (
    select trp_cancelled_at = now() - interval '1 day' from trip
      where trp_id = 'f0000000-0000-0000-0000-000000000011'
  ),
  'a trip already cancelled keeps its date'
);
select results_eq(
  $$
    select right(tmb_trip_id::text, 2), right(tmb_member_id::text, 1) from trip_member
      where tmb_group_id = 'aaaaaaaa-0000-0000-0000-000000000001'
      order by tmb_trip_id, tmb_member_id
  $$,
  $$
    values
      ('01', '2'), ('03', '2'), ('05', '2'), ('07', '2'), ('08', '3'), ('09', '1'), ('09', '3'),
      ('10', '1'), ('11', '1')
  $$,
  'only their seat in a trip to come is freed: they stay aboard the past ones'
);

select results_eq(
  $$
    select left(mbr_id::text, 1), right(mbr_id::text, 1) from member
      where mbr_role = 'ADMIN' and mbr_left_at is null and mbr_user_id is not null
        and mbr_group_id in (
          'aaaaaaaa-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000001',
          'cccccccc-0000-0000-0000-000000000001', 'eeeeeeee-0000-0000-0000-000000000001',
          'ffffffff-0000-0000-0000-000000000001'
        )
      order by mbr_id
  $$,
  $$ values ('a', '3'), ('b', '2'), ('e', '2'), ('f', '2') $$,
  'the longest-standing member runs the group left without an admin, and nobody is promoted elsewhere'
);
select is_empty(
  $$
    select mbr_id from member
      where mbr_id in (
          'a0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000001',
          'c0000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000001',
          'f1000000-0000-0000-0000-000000000001'
        )
        and (mbr_user_id is not null or mbr_left_at is null)
  $$,
  'every stay is finished and tied to nobody'
);
select is(
  (
    select count(*)::integer from member
      where mbr_id in (
        'a0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000001',
        'c0000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000001',
        'f1000000-0000-0000-0000-000000000001'
      )
  ),
  5,
  'the stays remain, since the amounts of the others rest on them'
);
select ok(
  (
    select mbr_left_at = now() - interval '2 hours' from member
      where mbr_id = 'f1000000-0000-0000-0000-000000000001'
  ),
  'a stay already finished keeps its date'
);

select results_eq(
  $$
    select icd_code, icd_revoked_at is not null from invitation_code
      where icd_code in ('AAAA2222', 'CCCC2222', 'DDDD2222')
      order by icd_code
  $$,
  $$ values ('AAAA2222', false), ('CCCC2222', true) $$,
  'the code of a group with nobody left is revoked, the one of a living group still works'
);

-- ---------------------------------------------------------------------------
-- What the others keep
-- ---------------------------------------------------------------------------
select is_empty(
  $$
    (select * from ledger_before except select * from ledger_entry)
    union all
    (select * from ledger_entry except select * from ledger_before)
  $$,
  'no amount of the ledger is changed, added or removed outside the erased group'
);
select is_empty(
  $$
    (select * from transfer_before except select * from transfer)
    union all
    (select * from transfer except select * from transfer_before)
  $$,
  'no transfer is changed, added or removed outside the erased group'
);
select is_empty(
  $$
    (select * from closing_before except select * from month_closing)
    union all
    (select * from month_closing except select * from closing_before)
  $$,
  'no month is reopened outside the erased group'
);

-- ---------------------------------------------------------------------------
-- Groups nobody has an account in
-- ---------------------------------------------------------------------------
select is_empty(
  $$ select * from group_row where group_id = 'dddddddd-0000-0000-0000-000000000001' $$,
  'the group of the last account is erased whole'
);
select is(
  (select count(*)::integer from organization where org_id = '0e000000-0000-0000-0000-000000000001'),
  1,
  'its organization stays'
);
select results_eq(
  $$
    select table_name, row_count from group_row
      where group_id = 'cccccccc-0000-0000-0000-000000000001'
      order by table_name
  $$,
  $$ values ('CARPOOL_GROUP', 1), ('INVITATION_CODE', 1), ('MEMBER', 2) $$,
  'a group stays as long as someone who left it has an account'
);

select throws_ok(
  $$ update ledger_entry set lge_amount_cents = 1 where lge_id = '1e000000-0000-0000-0000-000000000001' $$,
  'P0001', 'APPEND_ONLY',
  'an entry is still never changed'
);
select throws_ok(
  $$ delete from ledger_entry where lge_id = '1e000000-0000-0000-0000-000000000001' $$,
  'P0001', 'APPEND_ONLY',
  'an entry of a living group is still never deleted'
);
select throws_ok(
  $$ delete from month_closing where mcl_group_id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  'P0001', 'APPEND_ONLY',
  'a closing of a living group is still never deleted'
);
select throws_ok(
  $$ delete from transfer where trf_id = 'e1000000-0000-0000-0000-000000000004' $$,
  'P0001', 'APPEND_ONLY',
  'a transfer of a living group is still never deleted'
);
select throws_ok(
  $$ select private.erase_group('aaaaaaaa-0000-0000-0000-000000000001') $$,
  'P0001', 'GROUP_NOT_ABANDONED',
  'a living group is not erased'
);
select throws_ok(
  $$ select private.erase_group('cccccccc-0000-0000-0000-000000000001') $$,
  'P0001', 'GROUP_NOT_ABANDONED',
  'a group someone who left it could still read is not erased'
);
select throws_ok(
  $$ update ledger_entry set lge_amount_cents = 1 where lge_id = '1e000000-0000-0000-0000-000000000006' $$,
  'P0001', 'APPEND_ONLY',
  'an entry is not changed either in a group nobody has an account in'
);
select throws_ok(
  $$ update month_closing set mcl_closed_at = now() where mcl_group_id = '99999999-0000-0000-0000-000000000001' $$,
  'P0001', 'APPEND_ONLY',
  'nor is a closing'
);
select lives_ok(
  $$ select private.erase_group('99999999-0000-0000-0000-000000000001') $$,
  'a group nobody has an account in is erased'
);
select is_empty(
  $$ select * from group_row where group_id = '99999999-0000-0000-0000-000000000001' $$,
  'nothing is left of it'
);
select lives_ok(
  $$ select private.close_month('99999999-0000-0000-0000-000000000001', current_setting('test.last_month')::date) $$,
  'the monthly job passes over a group erased since it listed it'
);
select is_empty(
  $$ select * from group_row where group_id = '99999999-0000-0000-0000-000000000001' $$,
  'and writes nothing for it'
);

-- ---------------------------------------------------------------------------
-- A session that outlives its account
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claim.sub to '11111111-1111-1111-1111-111111111111';
set local request.jwt.claims to '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select lives_ok(
  $$ select public.delete_my_account() $$,
  'a request sent twice ends well'
);
select is_empty(
  $$ select * from public.preview_account_deletion() $$,
  'a deleted account leaves nothing more'
);
select is_empty(
  $$ select cpg_id from carpool_group $$,
  'a deleted account reads no group'
);
select throws_ok(
  $$ select * from public.preview_group('AAAA2222', 'dddddddd-0000-0000-0000-000000000001') $$,
  'P0001', 'NOT_AUTHENTICATED',
  'a deleted account does not try codes'
);
select throws_ok(
  $$ select * from public.join_group('AAAA2222', 'dddddddd-0000-0000-0000-000000000001') $$,
  'P0001', 'PROFILE_REQUIRED',
  'a deleted account does not come back into a group'
);

-- ---------------------------------------------------------------------------
-- What the others can still do
-- ---------------------------------------------------------------------------
set local request.jwt.claim.sub to '22222222-2222-2222-2222-222222222222';
set local request.jwt.claims to '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';

select lives_ok(
  $$
    select public.validate_trip(
      'f0000000-0000-0000-0000-000000000009', 800, null,
      '{a0000000-0000-0000-0000-000000000001,a0000000-0000-0000-0000-000000000003}', '{}', '{}'
    )
  $$,
  'a driver validates a past trip with a passenger who deleted their account'
);
select lives_ok(
  $$ select public.confirm_payment('e1000000-0000-0000-0000-000000000001') $$,
  'a creditor closes a transfer whose debtor deleted their account without declaring it'
);

set local request.jwt.claim.sub to '33333333-3333-3333-3333-333333333333';
set local request.jwt.claims to '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';

select lives_ok(
  $$ select public.declare_payment('e1000000-0000-0000-0000-000000000002') $$,
  'a debtor closes a transfer whose creditor deleted their account'
);
select lives_ok(
  $$ select public.validate_trip('f0000000-0000-0000-0000-000000000010', 800, now(), '{a0000000-0000-0000-0000-000000000001}', '{}', '{}') $$,
  'a driver corrects a validated trip without moving a passenger who deleted their account'
);
select throws_ok(
  $$
    select public.validate_trip(
      'f0000000-0000-0000-0000-000000000010', 800,
      (select trp_validated_at from trip where trp_id = 'f0000000-0000-0000-0000-000000000010'),
      '{}', '{a0000000-0000-0000-0000-000000000001}', '{}'
    )
  $$,
  'P0001', 'PASSENGER_LEFT',
  'a correction does not change the share of a passenger who deleted their account'
);

reset role;

select results_eq(
  $$
    select right(lge_debtor_id::text, 1), right(lge_creditor_id::text, 1), lge_amount_cents
      from ledger_entry
      where lge_kind = 'TRIP_SHARE' and lge_origin_id = 'f0000000-0000-0000-0000-000000000009'
      order by lge_debtor_id
  $$,
  $$ values ('1', '2', 267), ('3', '2', 267) $$,
  'the passenger who deleted their account counts in the shares like the others'
);
select results_eq(
  $$
    select right(lge_origin_id::text, 1), right(lge_debtor_id::text, 1),
        right(lge_creditor_id::text, 1), lge_amount_cents, right(lge_author_id::text, 1)
      from ledger_entry
      where lge_kind = 'PAYMENT' and lge_group_id = 'aaaaaaaa-0000-0000-0000-000000000001'
      order by lge_origin_id
  $$,
  $$ values ('1', '2', '1', 500, '2'), ('2', '1', '3', 300, '3'), ('4', '1', '2', 250, '1') $$,
  'closing a transfer alone books its payment, in the name of the one who is still there'
);
select results_eq(
  $$
    select right(trf_id::text, 1) from transfer
      where trf_group_id = 'aaaaaaaa-0000-0000-0000-000000000001' and trf_confirmed_at is not null
      order by trf_id
  $$,
  $$ values ('1'), ('2'), ('4'), ('8') $$,
  'both transfers are settled'
);

-- ---------------------------------------------------------------------------
-- The last account of a group, and accounts without one
-- ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claim.sub to '66666666-6666-6666-6666-666666666666';
set local request.jwt.claims to '{"sub":"66666666-6666-6666-6666-666666666666","role":"authenticated"}';

select results_eq(
  $$ select group_name, is_group_erased from public.preview_account_deletion() $$,
  $$ values ('Groupe C', true) $$,
  'someone who left a group is told that it goes with their account'
);
select lives_ok(
  $$ select public.delete_my_account() $$,
  'someone who left their only group deletes their account'
);

set local request.jwt.claim.sub to '55555555-5555-5555-5555-555555555555';
set local request.jwt.claims to '{"sub":"55555555-5555-5555-5555-555555555555","role":"authenticated"}';

select is_empty(
  $$ select * from public.preview_account_deletion() $$,
  'an account without a group leaves nothing'
);
select lives_ok(
  $$ select public.delete_my_account() $$,
  'an account without a name or a group is deleted too'
);

reset role;

select is_empty(
  $$ select * from group_row where group_id = 'cccccccc-0000-0000-0000-000000000001' $$,
  'the group goes with the last account that belonged to it'
);
select is_empty(
  $$
    select id from auth.users
      where id in ('55555555-5555-5555-5555-555555555555', '66666666-6666-6666-6666-666666666666')
  $$,
  'both accounts are gone'
);
select lives_ok(
  $$ select private.delete_account('12345678-0000-0000-0000-000000000000') $$,
  'deleting an account that does not exist by hand changes nothing'
);

-- ---------------------------------------------------------------------------
-- Coming back
-- ---------------------------------------------------------------------------
insert into auth.users (id, email) values
  ('77777777-7777-7777-7777-777777777777', 'alice@exemple.fr');

set local role authenticated;
set local request.jwt.claim.sub to '77777777-7777-7777-7777-777777777777';
set local request.jwt.claims to '{"sub":"77777777-7777-7777-7777-777777777777","role":"authenticated"}';

select is_empty(
  $$ select cpg_id from carpool_group $$,
  'the same address coming back finds none of its groups'
);
select is_empty(
  $$ select * from public.preview_account_deletion() $$,
  'nor anything it left'
);

reset role;
select * from finish();
rollback;
