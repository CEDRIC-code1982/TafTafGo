-- Brings back Charlie, the demonstration account that a reviewer deletes to try the deletion.
--
-- Run by hand in the SQL Editor. Unlike load_demo_data.sql, it may run during a review: Alix,
-- the other members, the group, their trips and the shared password stay as they are. Charlie
-- only takes a seat again in Noor's trips to come. See the README.
--
-- It only deletes what is left of Charlie's own account, when it no longer works as it should:
-- another password, or out of the group. As for any deleted account, the trips to come that
-- Charlie was driving are then cancelled. Everything happens in one transaction: a failure
-- changes nothing.
--
-- No password is written here: Charlie gets Alix's, which stays unknown to this script.
-- The setting demo.now is for supabase/tests/demo/load_demo_data.sh alone.
begin;

do $demo$
declare
  v_alix_email constant text := 'taftafgo.app+alix@gmail.com';
  v_charlie_email constant text := 'taftafgo.app+charlie@gmail.com';
  v_noor_email constant text := 'noor.taftafgo@example.com';

  v_now constant timestamptz :=
    coalesce(nullif(current_setting('demo.now', true), '')::timestamptz, now());
  v_today constant date := (v_now at time zone 'Europe/Paris')::date;

  v_user_id constant uuid := gen_random_uuid();
  v_member_id constant uuid := gen_random_uuid();

  v_group_id uuid;
  v_driver_id uuid;
  v_hash text;
  v_seal text;
  v_old_user_id uuid;
begin
  -- The demonstration group is the one Noor runs and Alix is in. Alix's password must still be
  -- the one load_demo_data.sql wrote, which its seal tells: it is the one the stores have.
  select noor.mbr_group_id, noor.mbr_id, a.encrypted_password,
      a.raw_app_meta_data ->> 'demo_password_seal'
    into v_group_id, v_driver_id, v_hash, v_seal
    from auth.users a
    join public.member alix on alix.mbr_user_id = a.id and alix.mbr_left_at is null
    join public.member noor
      on noor.mbr_group_id = alix.mbr_group_id
        and noor.mbr_role = 'ADMIN'
        and noor.mbr_left_at is null
    join auth.users n on n.id = noor.mbr_user_id
    where lower(a.email) = v_alix_email
      and lower(n.email) = v_noor_email
      and a.encrypted_password <> ''
      and a.raw_app_meta_data ->> 'demo_password_seal'
        = encode(extensions.digest(a.encrypted_password, 'sha256'), 'hex');

  if not found then
    raise exception 'DEMO_NOT_FOUND : rien n’a changé, lancer supabase/demo/load_demo_data.sql'
      using detail = 'Alix''s account, the demonstration group or the shared password is missing';
  end if;

  select u.id into v_old_user_id
    from auth.users u
    where lower(u.email) = v_charlie_email;

  if exists (
    select 1
      from auth.users u
      join public.member m on m.mbr_user_id = u.id
      where u.id = v_old_user_id
        and u.encrypted_password = v_hash
        and m.mbr_group_id = v_group_id
        and m.mbr_left_at is null
  ) then
    perform set_config('demo.status', 'Charlie était déjà là, rien n’a changé', true);
    return;
  end if;

  -- The trips are held before anything else, as the app does: the reviewer may be getting in
  -- one of them as Alix, and the seats are counted once that is done.
  perform 1
    from public.trip t
    where t.trp_driver_id = v_driver_id and t.trp_date > v_today
    order by t.trp_id
    for update;

  if v_old_user_id is not null then
    perform private.delete_account(v_old_user_id);
  end if;

  -- The auth server fails to read an account whose tokens are null: they are empty.
  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change, email_change_token_new
  )
    values (
      '00000000-0000-0000-0000-000000000000', v_user_id, 'authenticated', 'authenticated',
      v_charlie_email, v_hash, now(),
      '{"provider": "email", "providers": ["email"]}'::jsonb
        || jsonb_build_object('demo_password_seal', v_seal),
      '{}'::jsonb, now(), now(), '', '', '', ''
    );

  insert into auth.identities (
    provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at
  )
    values (
      v_user_id::text, v_user_id,
      jsonb_build_object('sub', v_user_id, 'email', v_charlie_email, 'email_verified', true),
      'email', now(), now(), now()
    );

  insert into public.profile (prf_user_id, prf_first_name) values (v_user_id, 'Charlie');
  insert into public.member (mbr_id, mbr_group_id, mbr_user_id, mbr_role, mbr_joined_at)
    values (v_member_id, v_group_id, v_user_id, 'MEMBER', v_now);

  insert into public.trip_member (tmb_trip_id, tmb_group_id, tmb_member_id, tmb_joined_at)
    select t.trp_id, v_group_id, v_member_id, v_now
      from public.trip t
      where t.trp_driver_id = v_driver_id
        and t.trp_date > v_today
        and t.trp_cancelled_at is null
        and (
          select count(*) from public.trip_member tm where tm.tmb_trip_id = t.trp_id
        ) < t.trp_seats;

  -- For the summary below; the setting ends with the transaction.
  perform set_config('demo.status', 'Charlie recréé', true);
end;
$demo$;

-- Before the commit: the SQL Editor shows the last result that has rows.
select current_setting('demo.status', true) as "Résultat";

commit;
