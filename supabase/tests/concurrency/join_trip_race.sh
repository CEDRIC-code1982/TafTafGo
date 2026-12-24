#!/usr/bin/env bash
# Race on the last seat: 20 members of a group call join_trip at the same time
# on a trip with one passenger seat. Exactly one gets the seat, the 19 others
# receive TRIP_FULL, and the trip ends with one passenger.
#
# pgTAP runs inside a single transaction and cannot open concurrent sessions,
# so this check drives 20 psql sessions against the local database. An advisory
# lock holds them back until all 20 are waiting, then releases them together.
#
# Usage: bash supabase/tests/concurrency/join_trip_race.sh [database URL]
# Default URL: the local stack started by `supabase db start`.
set -euo pipefail

DB_URL="${1:-postgresql://postgres:postgres@127.0.0.1:54322/postgres}"
RACERS=20
GATE_KEY=4242
GROUP_ID='dddddddd-0000-0000-0000-000000000001'
TRIP_ID='dddddddd-0000-0000-0000-0000000000ff'
LOG_DIR="$(mktemp -d)"

run_sql() {
  psql "$DB_URL" --no-psqlrc --quiet --tuples-only --no-align -v ON_ERROR_STOP=1 --command "$1"
}

# Index 0 drives, indexes 1 to RACERS race for the seat.
user_id() {
  printf 'dddddddd-0000-0000-0001-%012d' "$1"
}

member_id() {
  printf 'dddddddd-0000-0000-0002-%012d' "$1"
}

cleanup() {
  run_sql "
    delete from public.trip_member where tmb_trip_id = '$TRIP_ID';
    delete from public.trip where trp_id = '$TRIP_ID';
    delete from public.member where mbr_group_id = '$GROUP_ID';
    delete from public.carpool_group where cpg_id = '$GROUP_ID';
    delete from auth.users where id::text like 'dddddddd-0000-0000-0001-%';
  " >/dev/null || true
  rm -rf "$LOG_DIR"
}
trap cleanup EXIT

echo "Setting up a group of $((RACERS + 1)) members and a trip with one seat"
run_sql "
  insert into auth.users (id, email)
    select ('dddddddd-0000-0000-0001-' || lpad(i::text, 12, '0'))::uuid, 'race' || i || '@exemple.fr'
    from generate_series(0, $RACERS) i;
  insert into public.carpool_group (cpg_id, cpg_name) values ('$GROUP_ID', 'Course au dernier siège');
  insert into public.member (mbr_id, mbr_group_id, mbr_user_id, mbr_role)
    select ('dddddddd-0000-0000-0002-' || lpad(i::text, 12, '0'))::uuid, '$GROUP_ID',
      ('dddddddd-0000-0000-0001-' || lpad(i::text, 12, '0'))::uuid,
      case when i = 0 then 'ADMIN' else 'MEMBER' end
    from generate_series(0, $RACERS) i;
  insert into public.trip (trp_id, trp_group_id, trp_driver_id, trp_date, trp_price_cents, trp_seats, trp_departure_time, trp_return_time)
    values ('$TRIP_ID', '$GROUP_ID', '$(member_id 0)', (now() at time zone 'Europe/Paris')::date + 1, 800, 1, '08:00', '18:00');
" >/dev/null

# The gate: holds the advisory lock until every racer waits on it, 30 s at most.
run_sql "
  select pg_advisory_lock($GATE_KEY);
  do \$\$
  declare
    v_round integer := 0;
  begin
    while v_round < 600 and (
      select count(*) from pg_locks
      where locktype = 'advisory' and objid = $GATE_KEY and not granted
    ) < $RACERS loop
      perform pg_sleep(0.05);
      v_round := v_round + 1;
    end loop;
  end
  \$\$;
  select pg_advisory_unlock($GATE_KEY);
" >"$LOG_DIR/gate.log" 2>&1 &
GATE_PID=$!

until [ "$(run_sql "select count(*) from pg_locks where locktype = 'advisory' and objid = $GATE_KEY and granted")" = "1" ]; do
  sleep 0.1
done

echo "Releasing $RACERS members on the last seat"
RACER_PIDS=()
for i in $(seq 1 "$RACERS"); do
  uid="$(user_id "$i")"
  psql "$DB_URL" --no-psqlrc --quiet -v ON_ERROR_STOP=1 \
    --command "select pg_advisory_lock_shared($GATE_KEY)" \
    --command "set role authenticated" \
    --command "set request.jwt.claim.sub to '$uid'" \
    --command "set request.jwt.claims to '{\"sub\":\"$uid\",\"role\":\"authenticated\"}'" \
    --command "select public.join_trip('$TRIP_ID', 800)" \
    >"$LOG_DIR/racer_$i.log" 2>&1 &
  RACER_PIDS+=("$!")
done

joined=0
full=0
other=0
for i in $(seq 1 "$RACERS"); do
  if wait "${RACER_PIDS[$((i - 1))]}"; then
    joined=$((joined + 1))
  elif grep --quiet 'TRIP_FULL' "$LOG_DIR/racer_$i.log"; then
    full=$((full + 1))
  else
    other=$((other + 1))
    echo "Racer $i failed unexpectedly:"
    cat "$LOG_DIR/racer_$i.log"
  fi
done
wait "$GATE_PID"

passengers="$(run_sql "select count(*) from public.trip_member where tmb_trip_id = '$TRIP_ID'")"
echo "Joined: $joined, TRIP_FULL: $full, other errors: $other, passengers: $passengers"

if [ "$joined" -ne 1 ] || [ "$full" -ne $((RACERS - 1)) ] || [ "$other" -ne 0 ] || [ "$passengers" != "1" ]; then
  echo "FAIL: expected 1 seat taken and $((RACERS - 1)) TRIP_FULL"
  exit 1
fi

echo "PASS: one seat taken, $((RACERS - 1)) TRIP_FULL"
