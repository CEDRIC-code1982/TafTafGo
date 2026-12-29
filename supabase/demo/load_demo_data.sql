-- Demonstration accounts and group for the people who review the app for the stores.
--
-- Run by hand in the SQL Editor, just before a submission: it erases the previous
-- demonstration and builds a new one around today's date. Never during a review, unless Alix's
-- account is gone, out of the group or has another password: restore_charlie.sql is there for
-- the rest. See the README.
--
-- It only deletes the six accounts listed below, and the groups nobody else has an account in.
-- Everything happens in one transaction: a failure leaves the previous demonstration as it was.
--
-- No password is written here. The first run draws one and shows it once; the next ones keep it.
-- The setting demo.now is for supabase/tests/demo/load_demo_data.sh alone.
begin;

do $demo$
declare
  -- 1 Alix and 2 Charlie sign in with the password. Nobody signs in as 3 Noor, 4 Sacha, 5 Eden
  -- and 6 Lou: they have no password, and example.com receives no mail.
  v_emails constant text[] := array[
    'taftafgo.app+alix@gmail.com', 'taftafgo.app+charlie@gmail.com',
    'noor.taftafgo@example.com', 'sacha.taftafgo@example.com',
    'eden.taftafgo@example.com', 'lou.taftafgo@example.com'
  ];
  v_first_names constant text[] := array['Alix', 'Charlie', 'Noor', 'Sacha', 'Eden', 'Lou'];

  v_now constant timestamptz :=
    coalesce(nullif(current_setting('demo.now', true), '')::timestamptz, now());
  v_today constant date := (v_now at time zone 'Europe/Paris')::date;
  v_month constant date := date_trunc('month', v_today::timestamp)::date;
  v_last_month constant date := (v_month - interval '1 month')::date;
  v_first_month constant date := (v_month - interval '2 months')::date;
  v_started_at constant timestamptz := v_first_month::timestamp at time zone 'Europe/Paris';
  -- The last working day before today: the three days before always hold one.
  v_day_to_validate constant date := (
    select max(v_today - n) from generate_series(1, 3) n
      where extract(isodow from v_today - n) < 6
  );

  v_group_id constant uuid := gen_random_uuid();
  v_user_ids constant uuid[] := array(select gen_random_uuid() from generate_series(1, 6));
  v_member_ids constant uuid[] := array(select gen_random_uuid() from generate_series(1, 6));
  v_alix constant uuid := v_member_ids[1];
  v_charlie constant uuid := v_member_ids[2];
  v_noor constant uuid := v_member_ids[3];
  v_sacha constant uuid := v_member_ids[4];
  v_eden constant uuid := v_member_ids[5];
  v_lou constant uuid := v_member_ids[6];

  v_password text;
  v_hash text;
  v_seal text;
  v_old_group_ids uuid[];
  v_user_id uuid;
  v_kept_groups integer;
  v_to_pay integer;
  v_to_confirm integer;
  v_to_validate integer;
begin
  -- The password of the previous run, if one of the two accounts still has it as this script
  -- wrote it: the seal no longer matches once somebody changed the password, or once it was
  -- blanked to cut the access. A user cannot write raw_app_meta_data, where the seal is.
  select u.encrypted_password into v_hash
    from auth.users u
    where lower(u.email) = any (v_emails[1:2])
      and u.encrypted_password <> ''
      and u.raw_app_meta_data ->> 'demo_password_seal'
        = encode(extensions.digest(u.encrypted_password, 'sha256'), 'hex')
    order by u.email
    limit 1;

  -- A cost of 10 is the auth server's own: it may hash a password of another cost again at the
  -- next sign-in, which would break the seal.
  if v_hash is null then
    v_password := encode(extensions.gen_random_bytes(16), 'hex');
    v_hash := extensions.crypt(v_password, extensions.gen_salt('bf', 10));
  end if;
  v_seal := encode(extensions.digest(v_hash, 'sha256'), 'hex');

  -- The previous demonstration. Alix and Charlie go first, with their phones: the trips
  -- cancelled by the other departures have nobody left to notify.
  v_old_group_ids := array(
    select distinct m.mbr_group_id
      from public.member m
      join auth.users u on u.id = m.mbr_user_id
      where lower(u.email) = any (v_emails)
  );
  for v_user_id in
    select u.id from auth.users u
      where lower(u.email) = any (v_emails)
      order by array_position(v_emails, lower(u.email))
  loop
    perform private.delete_account(v_user_id);
  end loop;
  select count(*) into v_kept_groups
    from public.carpool_group g where g.cpg_id = any (v_old_group_ids);

  -- The accounts. The auth server fails to read an account whose tokens are null: they are
  -- empty.
  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change, email_change_token_new
  )
    select
      '00000000-0000-0000-0000-000000000000'::uuid, v_user_ids[i], 'authenticated',
      'authenticated', v_emails[i], case when i <= 2 then v_hash else '' end, now(),
      '{"provider": "email", "providers": ["email"]}'::jsonb
        || case
          when i <= 2 then jsonb_build_object('demo_password_seal', v_seal)
          else '{}'::jsonb
        end,
      '{}'::jsonb, now(), now(), '', '', '', ''
    from generate_series(1, 6) i;

  insert into auth.identities (
    provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at
  )
    select
      v_user_ids[i]::text, v_user_ids[i],
      jsonb_build_object('sub', v_user_ids[i], 'email', v_emails[i], 'email_verified', true),
      'email', now(), now(), now()
    from generate_series(1, 6) i;

  insert into public.profile (prf_user_id, prf_first_name)
    select v_user_ids[i], v_first_names[i] from generate_series(1, 6) i;

  -- Noor is the only admin and there is no invitation code: nobody can join.
  insert into public.carpool_group (cpg_id, cpg_name, cpg_created_at)
    values (v_group_id, 'Équipe Démo', v_started_at);
  insert into public.member (mbr_id, mbr_group_id, mbr_user_id, mbr_role, mbr_joined_at)
    select v_member_ids[i], v_group_id, v_user_ids[i],
      case when i = 3 then 'ADMIN' else 'MEMBER' end, v_started_at
    from generate_series(1, 6) i;

  with ride (driver_id, day, passenger_ids, is_validated) as (
    -- Two months ago, Alix drove Sacha on Tuesdays: Sacha owes Alix.
    select v_alix, v_first_month + n, array[v_sacha], true
      from generate_series(0, v_last_month - v_first_month - 1) n
      where extract(isodow from v_first_month + n) = 2
    union all
    -- Since last month, Noor drives Alix and Sacha on Tuesdays and Thursdays: Alix owes Noor.
    select v_noor, v_last_month + n, array[v_alix, v_sacha], true
      from generate_series(0, v_today - v_last_month - 1) n
      where extract(isodow from v_last_month + n) in (2, 4)
        and v_last_month + n <> v_day_to_validate
    union all
    -- The last working day, Alix drove: this trip is still to validate.
    select v_alix, v_day_to_validate, array[v_sacha, v_eden], false
    union all
    -- From today, Noor drives every working day for eight weeks. Charlie is in every trip
    -- after today, so that deleting that account frees seats at any time of a review. One of
    -- the four seats stays free for Alix.
    select v_noor, v_today + n,
        case
          when n > 0 then array[v_eden, v_lou, v_charlie]
          else array[v_eden, v_lou]
        end,
        false
      from generate_series(0, 55) n
      where extract(isodow from v_today + n) < 6
  ),
  added as (
    insert into public.trip (
      trp_group_id, trp_driver_id, trp_date, trp_departure_time, trp_return_time,
      trp_price_cents, trp_seats, trp_created_at, trp_validated_at
    )
      select
        v_group_id, r.driver_id, r.day, time '08:15', time '18:00', 800, 4, v_started_at,
        case when r.is_validated then (r.day + time '18:30') at time zone 'Europe/Paris' end
      from ride r
      returning trp_id, trp_driver_id, trp_date
  )
  insert into public.trip_member (tmb_trip_id, tmb_group_id, tmb_member_id, tmb_joined_at)
    select a.trp_id, v_group_id, p.member_id, v_started_at
      from added a
      join ride r on r.driver_id = a.trp_driver_id and r.day = a.trp_date
      cross join lateral unnest(r.passenger_ids) as p (member_id);

  -- The server's own functions share the prices, then close the months: no amount is computed
  -- here. The shares come first, a closed month takes none.
  perform private.book_trip_shares(t)
    from public.trip t
    where t.trp_group_id = v_group_id and t.trp_validated_at is not null;
  perform private.close_month(v_group_id, v_first_month);
  perform private.close_month(v_group_id, v_last_month);

  update public.transfer t
    set trf_declared_at = v_now
    where t.trf_group_id = v_group_id and t.trf_creditor_id = v_alix;

  -- No notification: the payment just declared is not announced, and the closing is noted as
  -- already told.
  delete from private.transfer_notice n
    where n.tfn_transfer_id in (
      select t.trf_id from public.transfer t where t.trf_group_id = v_group_id
    );
  insert into private.month_notice (mtn_group_id, mtn_month, mtn_day, mtn_kind)
    values (v_group_id, v_last_month, v_today, 'CLOSED');

  -- What the reviewers must find; anything else cancels the whole run.
  select
      count(*) filter (where t.trf_debtor_id = v_alix and t.trf_declared_at is null),
      count(*) filter (where t.trf_creditor_id = v_alix and t.trf_declared_at is not null)
    into v_to_pay, v_to_confirm
    from public.transfer t where t.trf_group_id = v_group_id;
  select count(*) into v_to_validate
    from public.trip t
    where t.trp_group_id = v_group_id and t.trp_driver_id = v_alix
      and t.trp_date < v_today and t.trp_validated_at is null and t.trp_cancelled_at is null;
  if v_to_pay <> 1 or v_to_confirm <> 1 or v_to_validate <> 1 then
    raise exception 'DEMO_INCOMPLETE'
      using detail = format(
        'to pay: %s, to confirm: %s, to validate: %s', v_to_pay, v_to_confirm, v_to_validate
      );
  end if;

  -- For the summary below; both settings end with the transaction.
  perform set_config('demo.password', coalesce(v_password, ''), true);
  perform set_config('demo.kept_groups', v_kept_groups::text, true);
end;
$demo$;

-- Before the commit: the SQL Editor shows the last result that has rows.
select
  'taftafgo.app+alix@gmail.com et taftafgo.app+charlie@gmail.com' as "Comptes",
  coalesce(nullif(current_setting('demo.password', true), ''), 'inchangé') as "Mot de passe",
  current_setting('demo.kept_groups', true) as "Groupes gardés (une autre personne y est)";

commit;
