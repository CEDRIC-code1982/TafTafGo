#!/usr/bin/env bash
# Plays the two scripts of supabase/demo/ on several days of the month, twice in a row, and
# after what a review can leave behind. pgTAP rolls everything back, while these scripts commit.
#
# The moments are all in the past, except the last run, which is now: deleting an account
# writes the real time of departure, which cannot come before the arrival.
#
# Usage: bash supabase/tests/demo/load_demo_data.sh
# Local stack only, and no URL to pass on purpose: it deletes the demonstration accounts.
set -euo pipefail

DB_URL='postgresql://postgres:postgres@127.0.0.1:54322/postgres'
DEMO_DIR="$(cd "$(dirname "$0")/../../demo" && pwd)"
ALIX_EMAIL='taftafgo.app+alix@gmail.com'
CHARLIE_EMAIL='taftafgo.app+charlie@gmail.com'
SIGN_IN_EMAILS="'$ALIX_EMAIL', '$CHARLIE_EMAIL'"
OTHER_EMAILS="'noor.taftafgo@example.com', 'sacha.taftafgo@example.com', 'eden.taftafgo@example.com', 'lou.taftafgo@example.com'"
NEIGHBOUR_ID='eeeeeeee-0000-0000-0000-000000000001'
NEIGHBOUR_GROUP_ID='eeeeeeee-0000-0000-0000-000000000002'

# Subqueries. Nobody but the script touches Noor: the group is the one Noor is in.
DEMO_GROUP="(select m.mbr_group_id from public.member m join auth.users u on u.id = m.mbr_user_id where u.email = 'noor.taftafgo@example.com')"
NOOR="(select m.mbr_id from public.member m join auth.users u on u.id = m.mbr_user_id where u.email = 'noor.taftafgo@example.com')"
ALIX="(select m.mbr_id from public.member m join auth.users u on u.id = m.mbr_user_id where u.email = '$ALIX_EMAIL' and m.mbr_group_id = $DEMO_GROUP)"
CHARLIE="(select m.mbr_id from public.member m join auth.users u on u.id = m.mbr_user_id where u.email = '$CHARLIE_EMAIL' and m.mbr_group_id = $DEMO_GROUP)"

run_sql() {
  psql "$DB_URL" --no-psqlrc --quiet --tuples-only --no-align -v ON_ERROR_STOP=1 --command "$1"
}

# play <script> <moment>: 'now' leaves the setting out, as in the SQL Editor.
play() {
  if [ "$2" = 'now' ]; then
    psql "$DB_URL" --no-psqlrc --quiet --tuples-only --no-align -v ON_ERROR_STOP=1 \
      --file "$DEMO_DIR/$1"
  else
    psql "$DB_URL" --no-psqlrc --quiet --tuples-only --no-align -v ON_ERROR_STOP=1 \
      --command "set demo.now = '$2'" --file "$DEMO_DIR/$1"
  fi
}

# Plays the full script as if it were $1 and prints the password column of its summary.
load_at() {
  play load_demo_data.sql "$1" | cut -d '|' -f 2
}

fail() {
  echo "FAIL: $1"
  exit 1
}

# expect <label> <expected> <sql>
expect() {
  local actual
  actual="$(run_sql "$3")"
  if [ "$actual" != "$2" ]; then
    fail "$1: expected '$2', got '$actual'"
  fi
}

# expect_new_password <label> <value>: never prints the value.
expect_new_password() {
  if [[ ! "$2" =~ ^[0-9a-f]{32}$ ]]; then
    fail "$1: no new password"
  fi
  expect "$1: password of both accounts" 2 "select count(*) from auth.users
    where email in ($SIGN_IN_EMAILS)
      and extensions.crypt('$2', encrypted_password) = encrypted_password"
}

expect_kept_password() {
  if [ "$2" != 'inchangé' ]; then
    fail "$1: the password should be kept"
  fi
}

delete_accounts() {
  run_sql "select private.delete_account(id) from auth.users
    where id = '$NEIGHBOUR_ID' or email in ($SIGN_IN_EMAILS, $OTHER_EMAILS)" >/dev/null
}

delete_charlie() {
  run_sql "select private.delete_account(id) from auth.users
    where email = '$CHARLIE_EMAIL'" >/dev/null
}

# Nothing may stay behind, and a cleanup that fails is a failure of the check. The status of
# the check itself is kept.
cleanup() {
  local status=$?
  local remaining
  trap - EXIT
  delete_accounts || echo 'FAIL: the test accounts could not be deleted'
  remaining="$(run_sql "select
    (select count(*) from auth.users
      where id = '$NEIGHBOUR_ID' or email in ($SIGN_IN_EMAILS, $OTHER_EMAILS))
    + (select count(*) from public.carpool_group
      where cpg_id = '$NEIGHBOUR_GROUP_ID' or cpg_name = 'Équipe Démo')")" || remaining='unknown'
  if [ "$remaining" != 0 ]; then
    echo "FAIL: test accounts and groups left behind: $remaining"
    if [ "$status" -eq 0 ]; then
      status=1
    fi
  fi
  exit "$status"
}
trap cleanup EXIT

neighbour() {
  run_sql "select md5(
    (select u::text from auth.users u where u.id = '$NEIGHBOUR_ID')
    || (select g::text from public.carpool_group g where g.cpg_id = '$NEIGHBOUR_GROUP_ID')
    || (select m::text from public.member m where m.mbr_group_id = '$NEIGHBOUR_GROUP_ID')
    || (select t::text from public.trip t where t.trp_group_id = '$NEIGHBOUR_GROUP_ID'))"
}

# demo_state <email to leave out>: a fingerprint of the demonstration without that account.
# Pass 'nobody' to leave no account out. The stays of deleted accounts are never part of it,
# nor are the trips they drove: replacing a Charlie that still exists adds a stay and cancels
# the trips to come that Charlie was driving.
demo_state() {
  run_sql "
    with left_out as (select u.id from auth.users u where u.email = '$1'),
    left_out_member as (
      select m.mbr_id from public.member m
        where m.mbr_user_id is null or m.mbr_user_id in (select id from left_out)
    ),
    line (content) as (
      select u::text from auth.users u
        where u.email in ($SIGN_IN_EMAILS, $OTHER_EMAILS) and u.id not in (select id from left_out)
      union all
      select g::text from public.carpool_group g where g.cpg_id = $DEMO_GROUP
      union all
      select m::text from public.member m
        where m.mbr_group_id = $DEMO_GROUP and m.mbr_id not in (select mbr_id from left_out_member)
      union all
      select t::text from public.trip t
        where t.trp_group_id = $DEMO_GROUP
          and t.trp_driver_id not in (select mbr_id from left_out_member)
      union all
      select tm::text from public.trip_member tm
        where tm.tmb_group_id = $DEMO_GROUP
          and tm.tmb_member_id not in (select mbr_id from left_out_member)
      union all
      select e::text from public.ledger_entry e where e.lge_group_id = $DEMO_GROUP
      union all
      select c::text from public.month_closing c where c.mcl_group_id = $DEMO_GROUP
      union all
      select t::text from public.transfer t where t.trf_group_id = $DEMO_GROUP
    )
    select count(*) || ' ' || md5(coalesce(string_agg(content, chr(10) order by content), ''))
      from line"
}

# expect_same_state <label> <before> <after>
expect_same_state() {
  if [ -z "$2" ] || [ "$2" != "$3" ]; then
    fail "$1: something else was changed"
  fi
}

# SQL date of a moment, in Paris.
day_of() {
  printf "('%s'::timestamptz at time zone 'Europe/Paris')::date" "$1"
}

# expect_charlie <label> <moment>: in every trip to come that has a seat, and in no other.
expect_charlie() {
  local today
  today="$(day_of "$2")"
  expect "$1: Charlie has Alix's password, and its seal" 1 \
    "select count(*) from auth.users c join auth.users a
        on a.encrypted_password = c.encrypted_password
          and a.raw_app_meta_data ->> 'demo_password_seal'
            = c.raw_app_meta_data ->> 'demo_password_seal'
      where c.email = '$CHARLIE_EMAIL' and a.email = '$ALIX_EMAIL'
        and c.encrypted_password <> ''"
  expect "$1: Charlie can sign in and has a name" 1 \
    "select count(*) from auth.users u
      join auth.identities i on i.user_id = u.id and i.provider = 'email'
      join public.profile p on p.prf_user_id = u.id and p.prf_first_name = 'Charlie'
      where u.email = '$CHARLIE_EMAIL' and u.email_confirmed_at is not null"
  expect "$1: Charlie is a member of one group" 1 \
    "select count(*) from public.member m join auth.users u on u.id = m.mbr_user_id
      where u.email = '$CHARLIE_EMAIL' and m.mbr_group_id = $DEMO_GROUP
        and m.mbr_role = 'MEMBER' and m.mbr_left_at is null"
  expect "$1: trips where Charlie should be and is not, or the reverse" 0 \
    "select count(*) from public.trip t
      where t.trp_group_id = $DEMO_GROUP
        and exists (
          select 1 from public.trip_member tm
          where tm.tmb_trip_id = t.trp_id and tm.tmb_member_id = $CHARLIE
        ) <> (
          t.trp_driver_id = $NOOR and t.trp_date > $today and t.trp_cancelled_at is null
          and t.trp_seats > (
            select count(*) from public.trip_member tm
            where tm.tmb_trip_id = t.trp_id and tm.tmb_member_id <> $CHARLIE
          )
        )"
  expect "$1: trips with more passengers than seats" 0 \
    "select count(*) from public.trip t
      where t.trp_group_id = $DEMO_GROUP and t.trp_seats < (
        select count(*) from public.trip_member tm where tm.tmb_trip_id = t.trp_id
      )"
}

# expect_demo <moment>: what the reviewers find after the full script.
expect_demo() {
  local today
  today="$(day_of "$1")"
  expect "$1: accounts" 6 \
    "select count(*) from auth.users where email in ($SIGN_IN_EMAILS, $OTHER_EMAILS)"
  expect "$1: accounts without a password" 4 \
    "select count(*) from auth.users where email in ($OTHER_EMAILS) and encrypted_password = ''"
  expect "$1: groups" 1 \
    "select count(*) from public.carpool_group where cpg_name = 'Équipe Démo'"
  expect "$1: members" 6 \
    "select count(*) from public.member where mbr_group_id = $DEMO_GROUP"
  expect "$1: closed months" 2 \
    "select count(*) from public.month_closing where mcl_group_id = $DEMO_GROUP"
  expect "$1: one repayment to pay, 2.67 a trip" t \
    "select count(*) = 1 and bool_and(trf_amount_cents % 267 = 0) from public.transfer
      where trf_debtor_id = $ALIX and trf_declared_at is null and trf_confirmed_at is null"
  expect "$1: one repayment to confirm, 4.00 a trip" t \
    "select count(*) = 1 and bool_and(trf_amount_cents % 400 = 0) from public.transfer
      where trf_creditor_id = $ALIX and trf_declared_at is not null and trf_confirmed_at is null"
  expect "$1: one trip to validate" 1 \
    "select count(*) from public.trip where trp_driver_id = $ALIX
      and trp_date < $today and trp_validated_at is null and trp_cancelled_at is null"
  expect "$1: a trip by Noor each working day for eight weeks" 40 \
    "select count(distinct trp_date) from public.trip where trp_driver_id = $NOOR
      and trp_date >= $today and trp_date < $today + 56"
  expect "$1: trips to come without a seat for Alix" 0 \
    "select count(*) from public.trip t
      where t.trp_group_id = $DEMO_GROUP and t.trp_date >= $today and t.trp_seats <= (
        select count(*) from public.trip_member tm where tm.tmb_trip_id = t.trp_id
      )"
  expect "$1: no trip at weekends" 0 \
    "select count(*) from public.trip where trp_group_id = $DEMO_GROUP
      and extract(isodow from trp_date) > 5"
  expect "$1: balanced months" 0 \
    "select count(*) from (select mms_month from public.member_month_share
      where mms_group_id = $DEMO_GROUP group by mms_month having sum(mms_net_cents) <> 0) x"
  expect "$1: no invitation code" 0 \
    "select count(*) from public.invitation_code where icd_group_id = $DEMO_GROUP"
  expect "$1: nothing to notify" 0 \
    "select (select count(*) from private.transfer_notice n
        join public.transfer t on t.trf_id = n.tfn_transfer_id where t.trf_group_id = $DEMO_GROUP)
      + (select count(*) from private.trip_notice n
        join public.trip t on t.trp_id = n.trn_trip_id where t.trp_group_id = $DEMO_GROUP)
      + (select count(*) from private.push where psh_group_id = $DEMO_GROUP)"
  expect "$1: closing already announced" 1 \
    "select count(*) from private.month_notice where mtn_group_id = $DEMO_GROUP
      and mtn_kind = 'CLOSED'
      and mtn_month = (date_trunc('month', ($today)::timestamp) - interval '1 month')::date"
  expect_charlie "$1" "$1"
}

# expect_restore <label> <moment>: Charlie comes back and nothing else moves, then a second run
# changes nothing at all.
expect_restore() {
  local before after result
  before="$(demo_state "$CHARLIE_EMAIL")"
  result="$(play restore_charlie.sql "$2")"
  if [ "$result" != 'Charlie recréé' ]; then
    fail "$1: unexpected result '$result'"
  fi
  after="$(demo_state "$CHARLIE_EMAIL")"
  expect_same_state "$1" "$before" "$after"
  expect_charlie "$1" "$2"

  before="$(demo_state nobody)"
  result="$(play restore_charlie.sql "$2")"
  if [ "$result" != 'Charlie était déjà là, rien n’a changé' ]; then
    fail "$1, second run: unexpected result '$result'"
  fi
  after="$(demo_state nobody)"
  expect_same_state "$1, second run" "$before" "$after"
}

# expect_restore_refused <label>: the error names the script to run, and nothing moves.
expect_restore_refused() {
  local before after output
  before="$(demo_state nobody)"
  if output="$(play restore_charlie.sql now 2>&1)"; then
    fail "$1: restore_charlie.sql should have stopped"
  fi
  if [[ "$output" != *DEMO_NOT_FOUND*load_demo_data.sql* ]]; then
    fail "$1: unexpected error: $output"
  fi
  after="$(demo_state nobody)"
  expect_same_state "$1" "$before" "$after"
}

delete_accounts
run_sql "
  insert into auth.users (id, email) values ('$NEIGHBOUR_ID', 'voisin@exemple.fr');
  insert into public.carpool_group (cpg_id, cpg_name) values ('$NEIGHBOUR_GROUP_ID', 'Voisins');
  insert into public.member (mbr_id, mbr_group_id, mbr_user_id, mbr_role)
    values ('$NEIGHBOUR_ID', '$NEIGHBOUR_GROUP_ID', '$NEIGHBOUR_ID', 'ADMIN');
  insert into public.trip (trp_group_id, trp_driver_id, trp_date, trp_price_cents, trp_seats, trp_departure_time, trp_return_time)
    values ('$NEIGHBOUR_GROUP_ID', '$NEIGHBOUR_ID', (now() at time zone 'Europe/Paris')::date + 1, 800, 3, '08:00', '18:00');
" >/dev/null
neighbour_before="$(neighbour)"

# In order: the 1st on a Monday before the closing time, the 1st on a Saturday, the 1st on a
# Sunday, the turn of the year, both clock changes, a 29 February, a 31 October, an ordinary
# Wednesday, then now. Each run also replays the script over the previous demonstration.
is_first=true
for moment in \
  '2026-06-01 08:30 Europe/Paris' '2026-08-01 12:00 Europe/Paris' \
  '2026-11-01 12:00 Europe/Paris' '2026-01-01 12:00 Europe/Paris' \
  '2026-03-29 12:00 Europe/Paris' '2026-10-25 12:00 Europe/Paris' \
  '2024-02-29 12:00 Europe/Paris' '2025-10-31 12:00 Europe/Paris' \
  '2026-06-17 12:00 Europe/Paris' 'now'; do
  password="$(load_at "$moment")"
  if [ "$is_first" = true ]; then
    expect_new_password "$moment" "$password"
    is_first=false
  else
    expect_kept_password "$moment" "$password"
  fi
  expect_demo "$moment"

  delete_charlie
  expect_restore "$moment, Charlie deleted" "$moment"
  echo "OK: $moment"
done

# During a review: Alix got in a trip, another trip is full and another one is cancelled.
password="$(load_at now)"
expect_kept_password 'before the review' "$password"
delete_charlie
today="$(day_of now)"
run_sql "
  insert into public.trip_member (tmb_trip_id, tmb_group_id, tmb_member_id)
    select trp_id, trp_group_id, $ALIX from public.trip
      where trp_driver_id = $NOOR and trp_date > $today order by trp_date limit 1;
  update public.trip set trp_seats = 2
    where trp_id = (select trp_id from public.trip
      where trp_driver_id = $NOOR and trp_date > $today order by trp_date offset 1 limit 1);
  update public.trip set trp_cancelled_at = now()
    where trp_id = (select trp_id from public.trip
      where trp_driver_id = $NOOR and trp_date > $today order by trp_date offset 2 limit 1);
" >/dev/null
expect_restore 'during a review' now
echo 'OK: Charlie restored during a review'

# Charlie still exists, and offers a trip on the next Saturday, when Noor has none: replacing
# the account cancels that trip, and no other.
saturday="(select $today + n from generate_series(1, 7) n where extract(isodow from $today + n) = 6)"
run_sql "
  update auth.users
    set encrypted_password = extensions.crypt('changed by a reviewer', extensions.gen_salt('bf', 4))
    where email = '$CHARLIE_EMAIL';
  insert into public.trip (trp_group_id, trp_driver_id, trp_date, trp_price_cents, trp_seats, trp_departure_time, trp_return_time)
    values ($DEMO_GROUP, $CHARLIE, $saturday, 800, 3, '08:00', '18:00');
" >/dev/null
expect_restore "Charlie's password changed" now
expect "Charlie's password changed: Charlie's own trip is cancelled" 1 \
  "select count(*) from public.trip where trp_group_id = $DEMO_GROUP
    and trp_date = $saturday and trp_cancelled_at is not null"
echo "OK: Charlie restored after another password"

# What restore_charlie.sql cannot repair, and what the full script does about it.
run_sql "update auth.users
  set encrypted_password = extensions.crypt('changed by a reviewer', extensions.gen_salt('bf', 4))
  where email in ($SIGN_IN_EMAILS)"
expect_restore_refused 'password changed by a reviewer'
password="$(load_at now)"
expect_new_password 'password changed by a reviewer' "$password"

run_sql "update auth.users set encrypted_password = '' where email in ($SIGN_IN_EMAILS)"
expect_restore_refused 'access cut'
password="$(load_at now)"
expect_new_password 'access cut' "$password"

run_sql "select private.delete_account(id) from auth.users where email = '$ALIX_EMAIL'" >/dev/null
expect_restore_refused 'Alix deleted'
password="$(load_at now)"
expect_kept_password 'Alix deleted' "$password"
expect_demo now

delete_charlie
password="$(load_at now)"
expect_kept_password 'Charlie deleted' "$password"
expect_demo now

run_sql "select private.delete_account(id) from auth.users
  where email in ($SIGN_IN_EMAILS, $OTHER_EMAILS)" >/dev/null
expect_restore_refused 'no demonstration'
run_sql "insert into auth.users (id, email, encrypted_password)
  values (gen_random_uuid(), '$ALIX_EMAIL', 'not ours')"
expect_restore_refused 'account that was already there'
password="$(load_at now)"
expect_new_password 'account that was already there' "$password"
expect_demo now
echo 'OK: passwords'

neighbour_after="$(neighbour)"
expect_same_state 'another group or account' "$neighbour_before" "$neighbour_after"

echo 'PASS: demonstration data'
