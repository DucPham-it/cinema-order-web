#!/usr/bin/env bash
(
set -eu
npm ci
npx playwright install chromium
tools=$(mktemp -d)
started=0
cleanup() {
  status=$?
  if (( started )); then
    node scripts/compose-acceptance.mjs --check-cleanup && "${dc[@]}" down -v || status=1
  fi
  rm -rf -- "$tools" || status=1
  exit "$status"
}
trap cleanup EXIT
npm install --prefix "$tools" --ignore-scripts --no-audit axe-core@4.14.1
export NODE_PATH="$tools/node_modules" COMPOSE_ACCEPTANCE_AXE=1 SANDBOX_TEST_LIVE=1 SANDBOX_TEST_BROWSER=1 SANDBOX_TEST_CONTRACT=1
if [[ -n "${MSYSTEM:-}" ]] && command -v cygpath >/dev/null; then
  export NODE_PATH="$(cygpath -w "$tools/node_modules")"
fi
export SANDBOX_TEST_DB=1 COMPOSE_ACCEPTANCE_CATALOG=1
export COMPOSE_ACCEPTANCE_PROJECT="compose-accept-$(date +%s)-$$"
export COMPOSE_PROJECT_NAME="$COMPOSE_ACCEPTANCE_PROJECT"
endpoint=$(node scripts/compose-acceptance.mjs --endpoint)
unset DOCKER_CONTEXT
export DOCKER_HOST="$endpoint"
dc=(docker compose -f compose.yaml -p "$COMPOSE_ACCEPTANCE_PROJECT")
node scripts/compose-acceptance.mjs --preflight
started=1
"${dc[@]}" up -d --build --wait --wait-timeout 240
node scripts/compose-acceptance.mjs --check-live
python3 scripts/check-artifacts.py --run node --test test/sandbox.test.js test/compose-acceptance.test.js
python3 scripts/check-artifacts.py --run node scripts/compose-acceptance.mjs
)
