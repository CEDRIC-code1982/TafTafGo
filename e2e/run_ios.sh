#!/usr/bin/env bash
# Runs the end-to-end tests on a booted iOS simulator, with the app built by
# build_ios.sh and the local Supabase stack.
#
# It refuses to start if the app does not talk to the local stack, or names a
# hosted Supabase project: the tests create accounts and groups, and must never
# do so in production.
#
# On the simulator, it replaces the installed TafTafGo app; the flows then clear
# the whole keychain of that simulator.
#
# Usage: bash e2e/run_ios.sh [simulator UDID] [flow or folder]
# Default: the only booted simulator, and every flow.
set -euo pipefail

MAESTRO_VERSION='2.14.0'
APP_PATH='.expo/e2e/TafTafGo.app'
BUNDLE_PATH="$APP_PATH/main.jsbundle"
LOCAL_SERVER='127\.0\.0\.1:54321'
HOSTED_SERVER='[a-z0-9]{20}\.supabase\.(co|in)'
DB_CONTAINER='supabase_db_taftafgo'

export MAESTRO_CLI_NO_ANALYTICS=1
export MAESTRO_CLI_ANALYSIS_NOTIFICATION_DISABLED=true

fail() {
  echo "$1" >&2
  exit 1
}

# The bundle is compiled to bytecode: search it as text, byte by byte.
bundle_contains() {
  LC_ALL=C grep -aEq "$1" "$BUNDLE_PATH"
}

cd "$(dirname "$0")/.."

command -v maestro > /dev/null || fail 'Maestro est introuvable dans le PATH.'
INSTALLED_VERSION="$(maestro --version 2>&1)"
[[ "$INSTALLED_VERSION" == *"$MAESTRO_VERSION"* ]] ||
  fail "Maestro $MAESTRO_VERSION attendu, version installée : $INSTALLED_VERSION"

[[ -f "$BUNDLE_PATH" ]] || fail 'App absente : lance « bash e2e/build_ios.sh ».'
bundle_contains "$LOCAL_SERVER" ||
  fail "L'app ne vise pas la base locale : relance « bash e2e/build_ios.sh »."
if bundle_contains "$HOSTED_SERVER"; then
  fail "L'app contient l'adresse d'un projet Supabase hébergé : tests refusés."
fi

DEVICE="${1:-}"
if [[ -z "$DEVICE" ]]; then
  BOOTED="$(xcrun simctl list devices booted | grep -oE '[0-9A-F]{8}(-[0-9A-F]{4}){3}-[0-9A-F]{12}' || true)"
  [[ -n "$BOOTED" ]] || fail 'Aucun simulateur iOS démarré : ouvre-en un (« open -a Simulator »).'
  [[ "$BOOTED" != *$'\n'* ]] ||
    fail "Plusieurs simulateurs démarrés, passe l'UDID choisi en argument :"$'\n'"$BOOTED"
  DEVICE="$BOOTED"
fi

run_sql() {
  docker exec -i "$DB_CONTAINER" psql -U postgres --no-psqlrc --quiet -v ON_ERROR_STOP=1 < "$1"
}

run_sql e2e/utils/reset_test_data.sql ||
  fail 'Remise à zéro impossible : Supabase local est-il démarré et à jour ?'
run_sql e2e/utils/load_test_data.sql ||
  fail 'Chargement des données de test impossible : la base locale est-elle à jour ?'

xcrun simctl install "$DEVICE" "$APP_PATH"
maestro --device "$DEVICE" test "${2:-e2e}"
