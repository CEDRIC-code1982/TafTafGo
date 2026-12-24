#!/usr/bin/env bash
# Builds the app the end-to-end tests run on: Release, for the iOS simulator,
# with its JavaScript embedded and the local Supabase stack as its server.
#
# The address and the key are passed by the environment and Expo is told to
# ignore the .env file, which may name the production project.
#
# Usage: bash e2e/build_ios.sh
# Needs: Xcode, and the local stack started by `npx supabase@3.6.0 start`.
set -euo pipefail

OUTPUT_DIR='.expo/e2e'

cd "$(dirname "$0")/.."

if ! STATUS="$(npx supabase@3.6.0 status -o env 2>/dev/null)"; then
  echo 'Supabase local est arrêté : lance « npx supabase@3.6.0 start ».' >&2
  exit 1
fi

# The key is recognised by its prefix, whatever the name of its variable.
if [[ ! "$STATUS" =~ sb_publishable_[A-Za-z0-9_-]+ ]]; then
  echo 'Clé « sb_publishable_ » introuvable dans « supabase status ».' >&2
  exit 1
fi
PUBLISHABLE_KEY="${BASH_REMATCH[0]}"

# A failed build must not leave the previous app behind.
rm -rf "$OUTPUT_DIR"

EXPO_NO_DOTENV=1 \
  EXPO_PUBLIC_SUPABASE_URL='http://127.0.0.1:54321' \
  EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY="$PUBLISHABLE_KEY" \
  npx expo run:ios --configuration Release --device generic --no-bundler --output "$OUTPUT_DIR"
