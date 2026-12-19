# Shared Playwright framework (N5)

`npm run test:e2e` starts isolated mock + Vite servers (4010–4012, 4173), runs Chromium, then stops them. Install Chromium once with `npx playwright install chromium`; on Windows with Edge already installed use `$env:PLAYWRIGHT_CHANNEL='msedge'`.

`helpers.js` reads examples from the committed contract. Intercepted responses are mock evidence. N1 adds Auth E2E, N2 Admin/Operations, N4 Customer and Guest; N5 owns runner/helpers and tests shared/N5 UI. Keep real API tests separate with a dedicated test DB. No test writes cloud/demo data.

Reports: `test-results/e2e.json`, HTML `playwright-report/`, screenshots/trace on failure. CI uploads these even on failure. Run `npx playwright show-report` to inspect.

## Compose test stack

Use Node 22 and the same browser installation as the mock suite. Configure the two N2 runners and test-only service keys as described in the [root README](../../README.md). Never supply production credentials. Reports and traces can contain request data.

```sh
# Requires the N2 runners on disk. This starts a fresh stack with disposable test keys.
W2_MIGRATE_SCRIPT=database/migrate-w3.mjs W2_SEED_SCRIPT=database/seed-w3.mjs node scripts/w2-compose.mjs
npm run test:e2e:compose
```

Run the second command only after initialization succeeds. For N2 login tests, export the same disposable seed password before starting Compose and keep it in the Playwright environment. Follow the [Compose instructions](../../README.md#compose-test-riêng-của-n5) for fixture prerequisites, credential checks and recovery. The dedicated config discovers only `tests/e2e-compose/*.spec.js`. It uses `http://localhost:4180`, checks Docker state, the disposable test database, successful initialization, three healthy services and the SPA before testing. It refuses to fall back to mock or demo. The Catalog smoke test blocks external browser requests. Add owner flows in this directory using relative URLs and test accounts only.

Inspect `test-results/compose/results.json`, failure screenshots and traces under `test-results/compose/artifacts` or run `npx playwright show-report playwright-report/compose`. Run `node --test test/n5-compose.test.js` to check guard logic without Docker. After the run, `docker compose -p cinema-w2-test -f docker-compose.w2-test.yml down` stops this project and discards its temporary database.
