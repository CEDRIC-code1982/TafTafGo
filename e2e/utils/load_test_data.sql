-- Loads what the end-to-end tests start from: one group per flow, so that the flows
-- run in any order. Run after reset_test_data.sql, on the local database only.
--
-- Every id reads e2e00000-0000-4000-8000-000000000<kind><number>, the kind being
-- 0 for a user, 1 for a group, 2 for a member and 3 for a trip.
begin;

create temporary table E2E_CLOCK on commit drop as
select
  today.CLK_TODAY,
  (date_trunc('month', today.CLK_TODAY) - interval '1 month')::date as CLK_LAST_MONTH,
  (date_trunc('month', today.CLK_TODAY) - interval '1 month') at time zone 'Europe/Paris'
    as CLK_STARTED_AT
from (select (now() at time zone 'Europe/Paris')::date as CLK_TODAY) today;

-- ---------------------------------------------------------------------------
-- People
-- ---------------------------------------------------------------------------

create temporary table E2E_PERSON (
  EPR_USER_ID uuid,
  EPR_FIRST_NAME text,
  EPR_EMAIL text
) on commit drop;

insert into E2E_PERSON (EPR_USER_ID, EPR_FIRST_NAME, EPR_EMAIL) values
  ('e2e00000-0000-4000-8000-000000000001', 'Alix', 'alix@e2e.test'),
  ('e2e00000-0000-4000-8000-000000000002', 'Noor', 'noor@e2e.test'),
  ('e2e00000-0000-4000-8000-000000000003', 'Sacha', 'sacha@e2e.test'),
  ('e2e00000-0000-4000-8000-000000000004', 'Eden', 'eden@e2e.test'),
  ('e2e00000-0000-4000-8000-000000000005', 'Lou', 'lou@e2e.test'),
  ('e2e00000-0000-4000-8000-000000000006', 'Charlie', 'charlie@e2e.test'),
  ('e2e00000-0000-4000-8000-000000000007', 'Morgan', 'morgan@e2e.test'),
  ('e2e00000-0000-4000-8000-000000000008', 'Robin', 'robin@e2e.test'),
  ('e2e00000-0000-4000-8000-000000000009', 'Dana', 'dana@e2e.test'),
  ('e2e00000-0000-4000-8000-000000000010', 'Ange', 'ange@e2e.test');

-- The auth server fails to read an account whose tokens are NULL: they are empty.
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change, email_change_token_new
)
select
  '00000000-0000-0000-0000-000000000000', EPR_USER_ID, 'authenticated', 'authenticated',
  EPR_EMAIL, '', now(),
  '{"provider": "email", "providers": ["email"]}', '{}', now(), now(),
  '', '', '', ''
from E2E_PERSON;

insert into auth.identities (
  provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at
)
select
  EPR_USER_ID::text, EPR_USER_ID,
  jsonb_build_object('sub', EPR_USER_ID, 'email', EPR_EMAIL, 'email_verified', true),
  'email', now(), now(), now()
from E2E_PERSON;

insert into PROFILE (PRF_USER_ID, PRF_FIRST_NAME)
select EPR_USER_ID, EPR_FIRST_NAME
from E2E_PERSON;

-- ---------------------------------------------------------------------------
-- Groups
-- ---------------------------------------------------------------------------

insert into CARPOOL_GROUP (CPG_ID, CPG_NAME, CPG_CREATED_AT)
select v.ID::uuid, v.NAME, c.CLK_STARTED_AT
from E2E_CLOCK c
cross join (values
  ('e2e00000-0000-4000-8000-000000000101', 'Groupe à rejoindre'),
  ('e2e00000-0000-4000-8000-000000000102', 'Groupe du trajet proposé'),
  ('e2e00000-0000-4000-8000-000000000103', 'Groupe du trajet à valider'),
  ('e2e00000-0000-4000-8000-000000000104', 'Groupe des soldes'),
  ('e2e00000-0000-4000-8000-000000000105', 'Groupe du compte à supprimer')
) as v (ID, NAME);

insert into MEMBER (MBR_ID, MBR_GROUP_ID, MBR_USER_ID, MBR_ROLE, MBR_JOINED_AT)
select v.ID::uuid, v.GROUP_ID::uuid, v.USER_ID::uuid, v.ROLE, c.CLK_STARTED_AT
from E2E_CLOCK c
cross join (values
  -- Alix invites.
  ('e2e00000-0000-4000-8000-000000000201', 'e2e00000-0000-4000-8000-000000000101',
    'e2e00000-0000-4000-8000-000000000001', 'ADMIN'),
  -- Noor drives, Sacha gets in.
  ('e2e00000-0000-4000-8000-000000000202', 'e2e00000-0000-4000-8000-000000000102',
    'e2e00000-0000-4000-8000-000000000002', 'ADMIN'),
  ('e2e00000-0000-4000-8000-000000000203', 'e2e00000-0000-4000-8000-000000000102',
    'e2e00000-0000-4000-8000-000000000003', 'MEMBER'),
  -- Eden drove, Lou was aboard, Charlie did not come.
  ('e2e00000-0000-4000-8000-000000000204', 'e2e00000-0000-4000-8000-000000000103',
    'e2e00000-0000-4000-8000-000000000004', 'ADMIN'),
  ('e2e00000-0000-4000-8000-000000000205', 'e2e00000-0000-4000-8000-000000000103',
    'e2e00000-0000-4000-8000-000000000005', 'MEMBER'),
  ('e2e00000-0000-4000-8000-000000000206', 'e2e00000-0000-4000-8000-000000000103',
    'e2e00000-0000-4000-8000-000000000006', 'MEMBER'),
  -- Morgan owes Robin.
  ('e2e00000-0000-4000-8000-000000000207', 'e2e00000-0000-4000-8000-000000000104',
    'e2e00000-0000-4000-8000-000000000007', 'MEMBER'),
  ('e2e00000-0000-4000-8000-000000000208', 'e2e00000-0000-4000-8000-000000000104',
    'e2e00000-0000-4000-8000-000000000008', 'ADMIN'),
  -- Dana deletes their account, Ange becomes admin.
  ('e2e00000-0000-4000-8000-000000000209', 'e2e00000-0000-4000-8000-000000000105',
    'e2e00000-0000-4000-8000-000000000009', 'ADMIN'),
  ('e2e00000-0000-4000-8000-000000000210', 'e2e00000-0000-4000-8000-000000000105',
    'e2e00000-0000-4000-8000-000000000010', 'MEMBER')
) as v (ID, GROUP_ID, USER_ID, ROLE);

insert into INVITATION_CODE (ICD_GROUP_ID, ICD_CODE, ICD_CREATED_BY, ICD_CREATED_AT, ICD_EXPIRES_AT)
values (
  'e2e00000-0000-4000-8000-000000000101', 'E2ETEST2', 'e2e00000-0000-4000-8000-000000000201',
  now(), now() + interval '7 days'
);

-- ---------------------------------------------------------------------------
-- A trip to validate: today, gone since midnight, whatever the time of the run
-- ---------------------------------------------------------------------------

insert into TRIP (
  TRP_ID, TRP_GROUP_ID, TRP_DRIVER_ID, TRP_DATE, TRP_DEPARTURE_TIME, TRP_RETURN_TIME,
  TRP_PRICE_CENTS, TRP_SEATS, TRP_CREATED_AT
)
select
  'e2e00000-0000-4000-8000-000000000301', 'e2e00000-0000-4000-8000-000000000103',
  'e2e00000-0000-4000-8000-000000000204', CLK_TODAY, '00:00', '00:01',
  800, 3, CLK_STARTED_AT
from E2E_CLOCK;

insert into TRIP_MEMBER (TMB_TRIP_ID, TMB_GROUP_ID, TMB_MEMBER_ID) values
  ('e2e00000-0000-4000-8000-000000000301', 'e2e00000-0000-4000-8000-000000000103',
    'e2e00000-0000-4000-8000-000000000205'),
  ('e2e00000-0000-4000-8000-000000000301', 'e2e00000-0000-4000-8000-000000000103',
    'e2e00000-0000-4000-8000-000000000206');

-- ---------------------------------------------------------------------------
-- A month to settle: one validated trip last month, closed by the server function
-- ---------------------------------------------------------------------------

insert into TRIP (
  TRP_ID, TRP_GROUP_ID, TRP_DRIVER_ID, TRP_DATE, TRP_DEPARTURE_TIME, TRP_RETURN_TIME,
  TRP_PRICE_CENTS, TRP_SEATS, TRP_CREATED_AT, TRP_VALIDATED_AT
)
select
  'e2e00000-0000-4000-8000-000000000302', 'e2e00000-0000-4000-8000-000000000104',
  'e2e00000-0000-4000-8000-000000000208', CLK_LAST_MONTH + 14, '08:00', '18:00',
  800, 3, CLK_STARTED_AT, CLK_STARTED_AT + interval '15 days'
from E2E_CLOCK;

insert into TRIP_MEMBER (TMB_TRIP_ID, TMB_GROUP_ID, TMB_MEMBER_ID) values
  ('e2e00000-0000-4000-8000-000000000302', 'e2e00000-0000-4000-8000-000000000104',
    'e2e00000-0000-4000-8000-000000000207');

insert into LEDGER_ENTRY (
  LGE_GROUP_ID, LGE_DEBTOR_ID, LGE_CREDITOR_ID, LGE_AMOUNT_CENTS, LGE_KIND, LGE_ORIGIN_ID,
  LGE_AUTHOR_ID, LGE_MONTH
)
select
  'e2e00000-0000-4000-8000-000000000104', 'e2e00000-0000-4000-8000-000000000207',
  'e2e00000-0000-4000-8000-000000000208', 400, 'TRIP_SHARE',
  'e2e00000-0000-4000-8000-000000000302', 'e2e00000-0000-4000-8000-000000000208',
  CLK_LAST_MONTH
from E2E_CLOCK;

do $$
begin
  perform private.close_month('e2e00000-0000-4000-8000-000000000104', CLK_LAST_MONTH)
    from E2E_CLOCK;
end;
$$;

commit;
