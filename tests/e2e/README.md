# Shared Playwright framework (N5)

`npm run test:e2e` starts isolated mock + Vite servers (4090–4092, 4193), runs Chromium, then stops them. The test mock always uses the contract examples even if the shell enables the stateful demo fixtures. Install Chromium once with `npx playwright install chromium`; on Windows with Edge already installed use `$env:PLAYWRIGHT_CHANNEL='msedge'`.

`helpers.js` reads examples from the committed contract. Intercepted responses are mock evidence. N1 adds Auth E2E, N2 Admin/Operations, N4 Customer and Guest; N5 owns runner/helpers and tests shared/N5 UI. Keep real API tests separate with a dedicated test DB. No test writes cloud/demo data.

Reports: `test-results/e2e.json`, HTML `playwright-report/mock/`, local screenshots and traces in `test-results/mock/` on failure. CI disables screenshots and traces for all attempts because they can include cookies, authorization headers and form data. CI publishes reports only after the artifact scan passes, including when a test fails. Run `npx playwright show-report playwright-report/mock` to inspect.

The regression fixtures and `npm run verify:w2` ignore inherited Playwright reporter destinations, including `PLAYWRIGHT_HTML_OUTPUT_DIR`, `PLAYWRIGHT_HTML_REPORT` and `PLAYWRIGHT_JSON_OUTPUT_FILE`. Direct Playwright CLI runs still honor environment overrides. Use a clean shell for those runs to avoid replacing another report.

## Compose test stack

Use Node 22, Docker Compose, the two project lockfiles and the same browser as the mock suite. Run commands from the repository root in a clean shell. Use only the [disposable test stack](../../README.md#compose-test-riêng-của-n5). Its database is in memory. Do not use demo or cloud credentials.

For a Catalog smoke test alone, start one fresh stack as shown below and run `npm run test:e2e:compose -- smoke.spec.js`. This uses the default reports in `test-results/compose` and `playwright-report/compose`. Stop that stack before starting the full check.

## Running all Compose suites

On each PR, the `Compose E2E` matrix runs `auth-staff`, `auth-customer`, `operations`, `booking` and `admin-cancel` on separate hosted runners. Each job uses its own Compose project and PostgreSQL tmpfs. CI runs the Knex migration and seed entry points, tears down the project on failure, and publishes only the scanned aggregate JSON. Raw Playwright output, screenshots and traces are excluded.

Core allows [10 login requests per IP every 15 minutes](../../services/api/src/middleware/http-security.js#L48). Running all specs through the same proxy can trigger HTTP 429 during Staff login. For the historical four-group summary, run the following four groups in sequence and then run [Admin cancellation](#ac06-admin-cancellation) separately. Each group starts with a fresh database and Core process. Confirm no other session is using the `cinema-w2-test` project before starting.

```powershell
$env:W2_MIGRATE_SCRIPT = "database/migrate-w3.mjs"
$env:W2_SEED_SCRIPT = "database/seed-w3.mjs"
$env:PLAYWRIGHT_CHANNEL = "msedge" # Omit for bundled Chromium.

$runId = [guid]::NewGuid().ToString()
foreach ($group in "auth-staff", "auth-customer", "operations", "booking") {
  node scripts/w2-compose.mjs
  if ($LASTEXITCODE -ne 0) { throw "Stack startup failed. Check the project before cleanup." }
  try {
    node scripts/w2-compose-check.mjs $group $runId
    if ($LASTEXITCODE -ne 0) { throw "Compose checks failed for $group" }
  } finally {
    docker compose -p cinema-w2-test -f docker-compose.w2-test.yml down
  }
  if ($LASTEXITCODE -ne 0) { throw "Stack cleanup failed" }
}
node scripts/w2-compose-check.mjs summary $runId
if ($LASTEXITCODE -ne 0) { throw "Incomplete Compose evidence" }
python scripts/check-artifacts.py "test-results/n5-compose/$runId"
if ($LASTEXITCODE -ne 0) { throw "Do not share these results" }
```

Leave `W3_SEED_PASSWORD` unset so each stack generates a temporary password. The [N5 runner](../../scripts/w2-compose-check.mjs) checks the project, temporary DB, migration exit code, services and SPA binding before preparing fixtures. It reads the temporary seed password from the initialization container and ignores stale fixture variables in the shell.

- **Auth Staff** runs the two N1 provisioning and password lifecycle scenarios. Both Auth groups require Mailpit in the same test project, running on loopback port 8026 with a working message API.
- **Auth Customer** runs three N1 scenarios using Mailpit and a separate booking fixture for the two customers and the free showtime. Keep it separate from Staff to avoid exhausting the shared login limit.
- **Operations** uses the [N2 check-in scenario](../../docs/evidence/w3-n2-local.md). The runner requires N3's unused `cinema-booking-seed:ticket:free-customer` on the second demo showtime. In a transaction it moves the first screening to three hours ago and the second to 15 minutes from now, preserving both durations. N1's helper derives the eight-character code inside the test API container. The runner passes `W3_N2_E2E=1` and `W3_N2_CHECK_IN_CODE` to Playwright. Expect one Admin and one Operations test. Start fresh after any check-in attempt because a successful scan consumes the ticket.
- **Booking** runs [N4's fixture script](../../scripts/seed-booking-e2e-fixtures.mjs) inside the test API container. The runner imports its temporary account and seat settings for six Booking Flow tests, three N1 payment tests and one Catalog smoke test.

### AC06 Admin cancellation

Use the same migration, seed and browser settings as above. Run the [N5 Admin test](../e2e-compose/n5-admin-cancel.spec.js) on a separate fresh stack because it consumes the same paid seat as the Guest test. The runner enables only this spec and records its result separately from the four groups.

```powershell
$adminRun = [guid]::NewGuid().ToString()
node scripts/w2-compose.mjs
if ($LASTEXITCODE) { throw "Stack startup failed" }
try {
  node scripts/w2-compose-check.mjs admin-cancel $adminRun
  if ($LASTEXITCODE) { throw "Admin cancellation failed" }
  python scripts/check-artifacts.py "test-results/n5-compose/$adminRun"
  if ($LASTEXITCODE) { throw "Check the local report" }
} finally {
  docker compose -p cinema-w2-test -f docker-compose.w2-test.yml down
}
```

Expect one pass. The Admin session must receive HTTP 202, then read the same booking via the refresh button until Core returns `cancelled`. Check the list and detail separately and require one cancellation POST. This covers booking status only.

### Four-group summary

Require all four summaries from the same checkout:

```text
auth-staff: 2 passed, 0 failed, 0 skipped, 0 flaky
auth-customer: 3 passed, 0 failed, 0 skipped, 0 flaky
operations: 2 passed, 0 failed, 0 skipped, 0 flaky
booking: 10 passed, 0 failed, 0 skipped, 0 flaky
```

The runner checks the current Playwright JSON report in memory. Missing or duplicate spec IDs, multiple tests under one ID, missing or extra tests per file, skips, unexpected outcomes, expected failures, retries and runner errors fail the command. Run `node --test test/n5-compose.test.js` to check these guards without Docker.

Keep failure screenshots and traces in `test-results/closeout-<group>` private. They may contain test credentials. Mock runs clean only their own output folders. Avoid overriding them with a shared parent directory.

### Local evidence

Use a new UUID for each full run. Each group reserves its own file once under `test-results/n5-compose/<runId>/`. The running marker is replaced with an allowlisted summary when the check finishes. Both `health` and `status` must be `passed`. After a failure, start a new run with a fresh UUID. The summary command accepts only the four expected groups with the same run ID, HEAD and dirty flag, valid timestamps, passed health and exact passing counts. The dirty flag cannot distinguish different uncommitted edits. Keep the checkout unchanged during the run and use a clean release commit for final verification.

Archive only the scanned `summary.json` from the current run. Individual checks without a UUID still write `test-results/n5-compose/<group>.json` for diagnostics. These files and old runs are excluded from the summary. See the [N5 checklist](../../docs/runbooks/n5-cloud-readiness.md).

<a id="n5-compose-acceptance"></a>
## N5 Compose acceptance

On Windows use Docker Desktop with Linux containers and Git Bash. Set `export N5_BASH="$(cygpath -w "$(command -v bash)")"` before starting. If `python3` points to WindowsApps and `python --version` reports Python 3, define `python3() { python -X utf8 "$@"; }` in the same shell. The block converts NODE_PATH for Windows Node. Keep the default local Docker context.

Copy the entire subshell including both parentheses for automatic cleanup on success or failure. Run in a fresh Bash shell with Node 22, Python 3 and Docker Compose v2+. Start in the repository root with ports 4182 and 8028 free. This check uses a disposable sandbox and consumes the Staff check-in failure limit. Never point it at a shared project. Use a new project per run. Keep the four owner suites separate.

```bash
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
```

The local block enables the database migration and seed check with `N5_SANDBOX_DB=1`. With the flags above, the two suites now contain 47 cases. Missing N5_BASH on Windows skips two shell tests. Check the skip count as well as the exit code.

`N5_CATALOG_UI=1` runs [Catalog UI](../../scripts/n5-catalog-ui.mjs) inside the guarded Compose runner, before the Staff checks. It requires axe, opens separate Guest, Admin and Manager sessions, and checks 27 reloads, 18 report views and three SSR widths. The runner compares all four report cells per row and the full seat summary with Core. It checks rendered bars for nonzero revenue and matching category ticks for all-zero reports. It parses the original share HTML for the title, heading and Open Graph title. No user creation or booking actions are submitted. These counts are separate from Node test counts. The default CI job uses the existing Staff runner without this optional local Catalog pass. For a repeat run, start a fresh disposable project to avoid consuming the login limit of an earlier run.

The project name must match the project used by the session tests. The guard accepts only a local Unix socket or Windows named pipe. It resolves the endpoint once and pins it through cleanup. Before startup it checks for existing containers, volumes and networks. Before browser tests it checks the IPv4 web port, all services, container IDs, names, project/service labels and volume/network ownership. The Staff login requires the exact local login URL. Axe reports PASSED only after the enabled checks finish. Without N5_AXE=1 it reports SKIPPED. If ownership cannot be verified again before cleanup, it stops without removing the stack. Inspect the project manually before retrying. Use LF line endings when copying the Bash block. The scanner checks both output streams before printing the test logs. The Admin, Manager and Staff sessions use separate browser contexts to verify login, cookie rotation, logout and refresh rejection. With `N5_SANDBOX_CONTRACT=1`, the runner compares every HTTP method and path in the live Core specification against the registry. Missing or extra operations fail the job. This check also runs before and after the restart in the sandbox job. It does not compare response schemas.

The browser checks the login and Staff forms at three widths, then verifies client-side validation. Each invalid field must expose its own visible error through aria-describedby. All six original POST bodies must contain only the unmodified qrToken. The test changes only the outgoing body of five check-in POSTs to obtain actual 422 responses from Core. The sixth request is unchanged and must return 429 with Retry-After in whole seconds (1–300). No response is mocked. The script requires the password toggle between the password field and submit, and uses Space to check both states and their accessible names. It signs out through the account menu (home redirect) or the original header button (login redirect), waits for the POST to finish, checks cookie removal and verifies that a protected URL redirects to login. It never needs a valid ticket. Do not enable debug traces or publish the sandbox credentials. See [N5 results](../../docs/evidence/release.md#n5-compose-acceptance).
