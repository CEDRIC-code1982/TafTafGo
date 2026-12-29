begin;
create extension if not exists pgtap with schema extensions;

select plan(12);

-- The night of the tests is Wednesday 10 March 2027: 30 days before is 8 February.

-- ---------------------------------------------------------------------------
-- Fixtures, inserted as the table owner
-- ---------------------------------------------------------------------------

-- Two accounts to delete, on both sides of the one that cannot be: they are gone through in
-- the order of their id.
insert into auth.users (id, email, created_at) values
  ('11111111-1111-1111-1111-111111111111', 'old-1@exemple.fr', '2027-02-08 02:39+00'),
  ('22222222-2222-2222-2222-222222222222', 'old-2-blocked@exemple.fr', '2026-12-01 10:00+00'),
  ('33333333-3333-3333-3333-333333333333', 'old-3@exemple.fr', '2026-12-01 10:00+00'),
  ('44444444-4444-4444-4444-444444444444', 'recent@exemple.fr', '2027-02-08 02:40+00'),
  ('55555555-5555-5555-5555-555555555555', 'named@exemple.fr', '2026-12-01 10:00+00'),
  ('66666666-6666-6666-6666-666666666666', 'member@exemple.fr', '2026-12-01 10:00+00'),
  ('77777777-7777-7777-7777-777777777777', 'former-member@exemple.fr', '2026-12-01 10:00+00');

insert into profile (prf_user_id, prf_first_name) values
  ('55555555-5555-5555-5555-555555555555', 'Nora');

insert into carpool_group (cpg_id, cpg_name, cpg_time_zone, cpg_created_at) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'Groupe A', 'Europe/Paris', '2026-12-01 10:00+00');

insert into member (mbr_group_id, mbr_user_id, mbr_role, mbr_joined_at, mbr_left_at) values
  ('aaaaaaaa-0000-0000-0000-000000000001', '66666666-6666-6666-6666-666666666666', 'ADMIN', '2026-12-01 10:00+00', null),
  ('aaaaaaaa-0000-0000-0000-000000000001', '77777777-7777-7777-7777-777777777777', 'MEMBER', '2026-12-01 10:00+00', '2026-12-15 10:00+00');

-- The sign-in log is only emptied by private.delete_account.
insert into auth.audit_log_entries (instance_id, id, payload, created_at) values
  ('00000000-0000-0000-0000-000000000000', 'ad000000-0000-0000-0000-000000000001',
    '{"action":"login","actor_id":"11111111-1111-1111-1111-111111111111","actor_username":"old-1@exemple.fr"}', '2027-02-08 02:39+00'),
  ('00000000-0000-0000-0000-000000000000', 'ad000000-0000-0000-0000-000000000005',
    '{"action":"login","actor_id":"55555555-5555-5555-5555-555555555555","actor_username":"named@exemple.fr"}', '2027-02-08 02:39+00');

insert into private.join_attempt (jat_user_id, jat_device_id, jat_succeeded, jat_created_at) values
  ('55555555-5555-5555-5555-555555555555', 'dddddddd-0000-0000-0000-000000000001', false, '2027-02-08 02:29+00'),
  ('55555555-5555-5555-5555-555555555555', 'dddddddd-0000-0000-0000-000000000002', true, '2027-02-08 02:29+00'),
  ('55555555-5555-5555-5555-555555555555', 'dddddddd-0000-0000-0000-000000000003', false, '2027-02-08 02:30+00'),
  ('55555555-5555-5555-5555-555555555555', 'dddddddd-0000-0000-0000-000000000004', false, '2027-03-10 02:00+00');

insert into day_plan (dpl_user_id, dpl_date, dpl_status) values
  ('55555555-5555-5555-5555-555555555555', '2027-03-02', 'REMOTE'),
  ('55555555-5555-5555-5555-555555555555', '2027-03-03', 'PASSENGER'),
  ('55555555-5555-5555-5555-555555555555', '2027-03-11', 'DRIVER');

-- Stands for anything that would keep an account from being deleted.
create table private.blocker (
  user_id uuid not null references auth.users (id)
);
insert into private.blocker (user_id) values ('22222222-2222-2222-2222-222222222222');

-- ---------------------------------------------------------------------------
-- Old entries
-- ---------------------------------------------------------------------------
select lives_ok(
  $$ select private.purge_old_entries('2027-03-10 02:30+00') $$,
  'the old entries are erased'
);

select results_eq(
  $$
    select jat_device_id::text from private.join_attempt
      where jat_user_id = '55555555-5555-5555-5555-555555555555'
      order by jat_device_id::text
  $$,
  $$
    values
      ('dddddddd-0000-0000-0000-000000000003'),
      ('dddddddd-0000-0000-0000-000000000004')
  $$,
  'an attempt is erased after 30 days, successful or not'
);

select results_eq(
  $$
    select dpl_date from day_plan
      where dpl_user_id = '55555555-5555-5555-5555-555555555555'
      order by dpl_date
  $$,
  $$ values ('2027-03-03'::date), ('2027-03-11'::date) $$,
  'a planned day is erased once past for more than 7 days'
);

-- ---------------------------------------------------------------------------
-- Accounts never completed
-- ---------------------------------------------------------------------------
select lives_ok(
  $$ select private.delete_unfinished_accounts('2027-03-10 02:40+00') $$,
  'an account that cannot be deleted does not make the run fail'
);

select results_eq(
  $$
    select email::text from auth.users
      where id in (
        '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222',
        '33333333-3333-3333-3333-333333333333', '44444444-4444-4444-4444-444444444444',
        '55555555-5555-5555-5555-555555555555', '66666666-6666-6666-6666-666666666666',
        '77777777-7777-7777-7777-777777777777'
      )
      order by id
  $$,
  $$
    values
      ('old-2-blocked@exemple.fr'),
      ('recent@exemple.fr'),
      ('named@exemple.fr'),
      ('member@exemple.fr'),
      ('former-member@exemple.fr')
  $$,
  'only old accounts without a name nor a group go, and one that is stuck keeps no other'
);

select results_eq(
  $$
    select payload ->> 'actor_username' from auth.audit_log_entries
      where id in ('ad000000-0000-0000-0000-000000000001', 'ad000000-0000-0000-0000-000000000005')
  $$,
  $$ values ('named@exemple.fr') $$,
  'the account is deleted along with its lines in the sign-in log'
);

select is(
  (
    select count(*)::integer from member
      where mbr_group_id = 'aaaaaaaa-0000-0000-0000-000000000001' and mbr_user_id is not null
  ),
  2,
  'no stay in a group lost its account'
);

delete from private.blocker;
select private.delete_unfinished_accounts('2027-03-10 02:40+00');

select is_empty(
  $$ select 1 from auth.users where email = 'old-2-blocked@exemple.fr' $$,
  'an account that was stuck is deleted at the next run'
);

-- ---------------------------------------------------------------------------
-- Accounts not used any more
-- ---------------------------------------------------------------------------

-- The query of the README, run by hand: a session refreshed since keeps an old account out.
insert into auth.sessions (id, user_id, refreshed_at) values
  ('5e000000-0000-0000-0000-000000000001', '55555555-5555-5555-5555-555555555555', '2028-06-01 10:00'),
  ('5e000000-0000-0000-0000-000000000002', '66666666-6666-6666-6666-666666666666', '2027-01-01 10:00');

select results_eq(
  $$
    select u.email::text
      from auth.users u
      left join auth.sessions s on s.user_id = u.id
      where u.id in ('55555555-5555-5555-5555-555555555555', '66666666-6666-6666-6666-666666666666')
      group by u.id
      having greatest(u.created_at, u.last_sign_in_at, max(s.refreshed_at) at time zone 'UTC')
        < '2029-06-01 10:00+00'::timestamptz - interval '2 years'
  $$,
  $$ values ('member@exemple.fr') $$,
  'the last activity takes the sessions into account'
);

-- ---------------------------------------------------------------------------
-- Privileges
-- ---------------------------------------------------------------------------
select is(
  (
    select count(*)::integer
      from pg_proc p
      where p.pronamespace = 'private'::regnamespace
        and p.proname::text = any (array[
          'purge_old_entries', 'is_account_unfinished', 'delete_unfinished_accounts'
        ])
        and not has_function_privilege('anon', p.oid, 'execute')
        and not has_function_privilege('authenticated', p.oid, 'execute')
  ),
  3,
  'the 3 functions of the cleaning are closed to clients'
);

set local role authenticated;

select throws_ok(
  $$ select private.delete_unfinished_accounts(now()) $$,
  '42501', 'permission denied for function delete_unfinished_accounts',
  'a member does not start the cleaning'
);

reset role;

-- ---------------------------------------------------------------------------
-- When it all runs
-- ---------------------------------------------------------------------------
select results_eq(
  $$
    select jobname::text, schedule::text, active from cron.job
      where jobname in ('purge-old-entries', 'delete-unfinished-accounts')
      order by jobname::text
  $$,
  $$
    values
      ('delete-unfinished-accounts', '40 2 * * *', true),
      ('purge-old-entries', '30 2 * * *', true)
  $$,
  'the cleaning runs every night, in two separate jobs'
);

select * from finish();
rollback;
