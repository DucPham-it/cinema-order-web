# Playwright end-to-end tests

`npm run test:e2e` starts isolated mock + Vite servers (4090–4092, 4193), runs Chromium, then stops them. The test mock always uses the contract examples even if the shell enables the stateful demo fixtures. Install Chromium once with `npx playwright install chromium`; on Windows with Edge already installed use `$env:PLAYWRIGHT_CHANNEL='msedge'`.

`helpers.js` reads examples from the committed contract. Intercepted responses are mock evidence. The mock suite covers shared UI, authentication, catalog, operations and Guest and Customer booking. Keep real API tests separate with a dedicated test DB. No test writes cloud/demo data.

Reports: `test-results/e2e.json`, HTML `playwright-report/mock/`, local screenshots and traces in `test-results/mock/` on failure. CI disables screenshots and traces for all attempts because they can include cookies, authorization headers and form data. CI publishes reports only after the artifact scan passes, including when a test fails. Run `npx playwright show-report playwright-report/mock` to inspect.

The regression fixtures and `npm run verify:local` ignore inherited Playwright reporter destinations, including `PLAYWRIGHT_HTML_OUTPUT_DIR`, `PLAYWRIGHT_HTML_REPORT` and `PLAYWRIGHT_JSON_OUTPUT_FILE`. Direct Playwright CLI runs still honor environment overrides. Use a clean shell for those runs to avoid replacing another report.

## Compose test stack

Use Node 22, Docker Compose, the two project lockfiles and the same browser as the mock suite. Run commands from the repository root in a clean shell. Use only the [disposable test stack](../../README.md#kiểm-thử). Its database is in memory. Do not use demo or cloud credentials.

For a Catalog smoke test alone, start one fresh stack as shown below and run `npm run test:e2e:compose -- smoke.spec.js`. This uses the default reports in `test-results/compose` and `playwright-report/compose`. Stop that stack before starting the full check.

## Running all Compose suites

On each PR, the `Compose E2E` matrix runs `auth-staff`, `auth-customer`, `operations`, `booking` and `admin-cancel` on separate hosted runners. Each job uses its own Compose project and PostgreSQL tmpfs. CI runs the Knex migration and seed entry points, tears down the project on failure, and publishes only the scanned aggregate JSON. Raw Playwright output, screenshots and traces are excluded.

Core allows [10 login requests per IP every 15 minutes](../../services/api/src/middleware/http-security.js#L48). Running all specs through the same proxy can trigger HTTP 429 during Staff login. For the historical four-group summary, run the following four groups in sequence and then run [Admin cancellation](#ac06-admin-cancellation) separately. Each group starts with a fresh database and Core process. Confirm no other session is using the `cinema-integration-test` project before starting.

```powershell
$env:TEST_DB_MIGRATION_SCRIPT = "database/migrate-test.mjs"
$env:TEST_DB_SEED_SCRIPT = "database/seed-test.mjs"
$env:PLAYWRIGHT_CHANNEL = "msedge" # Omit for bundled Chromium.

$runId = [guid]::NewGuid().ToString()
foreach ($group in "auth-staff", "auth-customer", "operations", "booking") {
  node scripts/start-integration-compose.mjs
  if ($LASTEXITCODE -ne 0) { throw "Stack startup failed. Check the project before cleanup." }
  try {
    node scripts/compose-e2e-check.mjs $group $runId
    if ($LASTEXITCODE -ne 0) { throw "Compose checks failed for $group" }
  } finally {
    docker compose -p cinema-integration-test -f compose.integration.yaml down
  }
  if ($LASTEXITCODE -ne 0) { throw "Stack cleanup failed" }
}
node scripts/compose-e2e-check.mjs summary $runId
if ($LASTEXITCODE -ne 0) { throw "Incomplete Compose evidence" }
python scripts/check-artifacts.py "test-results/compose-e2e/$runId"
if ($LASTEXITCODE -ne 0) { throw "Do not share these results" }
```

Leave `TEST_SEED_PASSWORD` unset so each stack generates a temporary password. The [Compose runner](../../scripts/compose-e2e-check.mjs) checks the project, temporary DB, migration exit code, services and SPA binding before preparing fixtures. It reads the temporary seed password from the initialization container and ignores stale fixture variables in the shell.

- **Auth Staff** runs the two provisioning and password lifecycle scenarios. Both Auth groups require Mailpit in the same test project, running on loopback port 8026 with a working message API.
- **Auth Customer** runs three authentication scenarios using Mailpit and a separate booking fixture for the two customers and the free showtime. Keep it separate from Staff to avoid exhausting the shared login limit.
- **Operations** tests the check-in flow. The runner requires the unused `cinema-booking-seed:ticket:free-customer` on the second demo showtime. In a transaction it moves the first screening to three hours ago and the second to 15 minutes from now, preserving both durations. The runner derives the eight-character code inside the test API container. The runner passes `E2E_OPERATIONS_ENABLED=1` and `E2E_CHECK_IN_CODE` to Playwright. Expect one Admin and one Operations test. Start fresh after any check-in attempt because a successful scan consumes the ticket.
- **Booking** runs [booking fixture script](../../scripts/seed-booking-e2e-fixtures.mjs) inside the test API container. The runner imports its temporary account and seat settings for six Booking Flow tests, three payment lifecycle tests and one Catalog smoke test.

### AC06 Admin cancellation

Use the same migration, seed and browser settings as above. Run the [Admin cancellation test](../e2e-compose/admin-cancellation.spec.js) on a separate fresh stack because it consumes the same paid seat as the Guest test. The runner enables only this spec and records its result separately from the four groups.

```powershell
$adminRun = [guid]::NewGuid().ToString()
node scripts/start-integration-compose.mjs
if ($LASTEXITCODE) { throw "Stack startup failed" }
try {
  node scripts/compose-e2e-check.mjs admin-cancel $adminRun
  if ($LASTEXITCODE) { throw "Admin cancellation failed" }
  python scripts/check-artifacts.py "test-results/compose-e2e/$adminRun"
  if ($LASTEXITCODE) { throw "Check the local report" }
} finally {
  docker compose -p cinema-integration-test -f compose.integration.yaml down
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

The runner checks the current Playwright JSON report in memory. Missing or duplicate spec IDs, multiple tests under one ID, missing or extra tests per file, skips, unexpected outcomes, expected failures, retries and runner errors fail the command. Run `node --test test/compose-stack.test.js` to check these guards without Docker.

Keep failure screenshots and traces in `test-results/closeout-<group>` private. They may contain test credentials. Mock runs clean only their own output folders. Avoid overriding them with a shared parent directory.

### Local evidence

Use a new UUID for each full run. Each group reserves its own file once under `test-results/compose-e2e/<runId>/`. The running marker is replaced with an allowlisted summary when the check finishes. Both `health` and `status` must be `passed`. After a failure, start a new run with a fresh UUID. The summary command accepts only the four expected groups with the same run ID, HEAD and dirty flag, valid timestamps, passed health and exact passing counts. The dirty flag cannot distinguish different uncommitted edits. Keep the checkout unchanged during the run and use a clean release commit for final verification.

Archive only the scanned `summary.json` from the current run. Individual checks without a UUID still write `test-results/compose-e2e/<group>.json` for diagnostics. These files and old runs are excluded from the summary.

<a id="compose-acceptance"></a>
## Compose acceptance

On Windows use Docker Desktop with Linux containers and Git Bash. Set `export COMPOSE_TEST_BASH="$(cygpath -w "$(command -v bash)")"` before starting. If `python3` points to WindowsApps and `python --version` reports Python 3, define `python3() { python -X utf8 "$@"; }` in the same shell. The block converts NODE_PATH for Windows Node. Keep the default local Docker context.

Run from the repository root with Node 22, Python 3, Docker Compose v2 and ports 4182 and 8028 free. The script runs in a disposable sandbox.

```bash
bash scripts/compose-acceptance.sh
```

The local script enables the database migration and seed check with `SANDBOX_TEST_DB=1`. Missing COMPOSE_TEST_BASH on Windows skips two shell tests. Check the skip count as well as the exit code.

`COMPOSE_ACCEPTANCE_CATALOG=1` runs [Catalog UI](../../scripts/catalog-ui-acceptance.mjs) inside the guarded Compose runner, before the Staff checks. It requires axe, opens separate Guest, Admin and Manager sessions, and checks 27 reloads, 18 report views and three SSR widths. The runner compares all four report cells per row and the full seat summary with Core. It checks rendered bars for nonzero revenue and matching category ticks for all-zero reports. It parses the original share HTML for the title, heading and Open Graph title. No user creation or booking actions are submitted. These counts are separate from Node test counts. The default CI job uses the existing Staff runner without this optional local Catalog pass. For a repeat run, start a fresh disposable project to avoid consuming the login limit of an earlier run.

The project name must match the project used by the session tests. The guard accepts only a local Unix socket or Windows named pipe. It resolves the endpoint once and pins it through cleanup. Before startup it checks for existing containers, volumes and networks. Before browser tests it checks the IPv4 web port, all services, container IDs, names, project/service labels and volume/network ownership. The Staff login requires the exact local login URL. Axe reports PASSED only after the enabled checks finish. Without COMPOSE_ACCEPTANCE_AXE=1 it reports SKIPPED. If ownership cannot be verified again before cleanup, it stops without removing the stack. Inspect the project manually before retrying. The scanner checks both output streams before printing the test logs. The Admin, Manager and Staff sessions use separate browser contexts to verify login, cookie rotation, logout and refresh rejection. With `SANDBOX_TEST_CONTRACT=1`, the runner compares every HTTP method and path in the live Core specification against the registry. Missing or extra operations fail the job. This check also runs before and after the restart in the sandbox job. It does not compare response schemas.

The browser checks the login and Staff forms at three widths, then verifies client-side validation. Each invalid field must expose its own visible error through aria-describedby. All six original POST bodies must contain only the unmodified qrToken. The test changes only the outgoing body of five check-in POSTs to obtain actual 422 responses from Core. The sixth request is unchanged and must return 429 with Retry-After in whole seconds (1–300). No response is mocked. The script requires the password toggle between the password field and submit, and uses Space to check both states and their accessible names. It signs out through the account menu (home redirect) or the original header button (login redirect), waits for the POST to finish, checks cookie removal and verifies that a protected URL redirects to login. It never needs a valid ticket. Do not enable debug traces or publish the sandbox credentials.
