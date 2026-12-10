# Shared Playwright framework (N5)

`npm run test:e2e` starts isolated mock + Vite servers (4010–4012, 4173), runs Chromium, then stops them. Install Chromium once with `npx playwright install chromium`; on Windows with Edge already installed use `$env:PLAYWRIGHT_CHANNEL='msedge'`.

`helpers.js` reads examples from the committed contract. Intercepted responses are mock evidence. N1 adds Auth E2E, N2 Admin/Operations, N4 Customer and Guest; N5 owns runner/helpers and tests shared/N5 UI. Keep real API tests separate with a dedicated test DB. No test writes cloud/demo data.

Reports: `test-results/e2e.json`, HTML `playwright-report/`, screenshots/trace on failure. CI uploads these even on failure. Run `npx playwright show-report` to inspect.
