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
    node scripts/n5-compose-acceptance.mjs --check-cleanup && "${dc[@]}" down -v || status=1
  fi
  rm -rf -- "$tools" || status=1
  exit "$status"
}
trap cleanup EXIT
npm install --prefix "$tools" --ignore-scripts --no-audit axe-core@4.14.1
export NODE_PATH="$tools/node_modules" N5_AXE=1 N5_SANDBOX_LIVE=1 N5_SANDBOX_BROWSER=1 N5_SANDBOX_CONTRACT=1
if [[ -n "${MSYSTEM:-}" ]] && command -v cygpath >/dev/null; then
  export NODE_PATH="$(cygpath -w "$tools/node_modules")"
fi
export N5_SANDBOX_DB=1 N5_CATALOG_UI=1
export N5_ACCEPTANCE_PROJECT="n5-accept-$(date +%s)-$$"
export COMPOSE_PROJECT_NAME="$N5_ACCEPTANCE_PROJECT"
endpoint=$(node scripts/n5-compose-acceptance.mjs --endpoint)
unset DOCKER_CONTEXT
export DOCKER_HOST="$endpoint"
dc=(docker compose -f compose.yaml -p "$N5_ACCEPTANCE_PROJECT")
node scripts/n5-compose-acceptance.mjs --preflight
started=1
"${dc[@]}" up -d --build --wait --wait-timeout 240
node scripts/n5-compose-acceptance.mjs --check-live
python3 scripts/check-artifacts.py --run node --test test/n5-sandbox.test.js test/n5-compose-acceptance.test.js
python3 scripts/check-artifacts.py --run node scripts/n5-compose-acceptance.mjs
)
