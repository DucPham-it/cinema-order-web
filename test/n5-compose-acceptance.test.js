import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import test from "node:test";
import { parse } from "yaml";
import { focusIndicator, matchesRead, reportRows, sharePage, visibleChart } from "../scripts/n5-catalog-ui.mjs";
import { chromium } from "@playwright/test";
import { localEndpoint, loginStaff, checkSubmitFocus, logoutStaff, axeStatus, checkResources, expectStatus, failureSummary, checkFieldError, handleCheckIn, validRetryAfter } from "../scripts/n5-compose-acceptance.mjs";

const raw = " k7m9 - q3xa ";
function submit(attempt, body, method = "POST") {
  return handleCheckIn({
    request: () => ({ method: () => method, postData: () => body }),
    abort: () => "blocked",
    continue: options => options ?? "unchanged",
  }, raw, attempt);
}

test("only replace the first five valid requests, preserving the sixth", () => {
  const body = JSON.stringify({ qrToken: raw });
  for (let i = 1; i <= 5; i++) {
    assert.deepEqual(submit(i, body), { postData: JSON.stringify({ qrToken: "INVALID0" }) });
  }
  assert.equal(submit(6, body), "unchanged");
  assert.equal(submit(7, body), "blocked");
});

test("reject malformed or changed requests before replacement and rate limiting", () => {
  for (let i = 1; i <= 6; i++) {
    for (const body of [null, "{", "{}", JSON.stringify({ wrongField: true }),
      JSON.stringify({ qrToken: raw.trim() }), JSON.stringify({ qrToken: raw, extra: true })]) {
      assert.equal(submit(i, body), "blocked");
    }
    assert.equal(submit(i, JSON.stringify({ qrToken: raw }), "PUT"), "blocked");
  }
});

test("Core Retry-After must be decimal seconds inside the five-minute window", () => {
  for (const value of ["1", "120", "300"]) assert.ok(validRetryAfter(value));
  for (const value of [undefined, "", "0", "-1", "0.5", "301", "Infinity", "1e9", "0x10", "+5", " 5"]) {
    assert.equal(validRetryAfter(value), false);
  }
});

test("password errors require invalid state and the correct accessible description", {
  skip: process.env.N5_SANDBOX_LIVE !== "1",
}, async () => {
  const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || undefined });
  try {
    const page = await browser.newPage();
    await page.setContent('<input type="password" aria-invalid="true" aria-describedby="pwd">' +
      '<p id="pwd">Nhập mật khẩu.</p><p id="email">Email không hợp lệ.</p>');
    const field = page.locator("input");
    const check = () => checkFieldError(field, "Nhập mật khẩu.", 250);
    await check();
    await field.evaluate(el => el.removeAttribute("aria-describedby"));
    await assert.rejects(check);
    await field.evaluate(el => el.setAttribute("aria-describedby", "email"));
    await assert.rejects(check);
    await field.evaluate(el => {
      el.setAttribute("aria-describedby", "pwd");
      el.removeAttribute("aria-invalid");
    });
    await assert.rejects(check);
  } finally {
    await browser.close();
  }
});

const project = "n5-accept-123-4";
function inspectProject(phase, options = {}) {
  const services = { web: {}, initialize: {}, api: {} };
  const ids = Object.keys(services).map((_, i) => String(i).repeat(64));
  const config = { name: project, services, volumes: { db: { name: project + "_db" } },
    networks: { local: { name: project + "_local" } } };
  checkResources(project, phase, (...args) => {
    if (args.includes("config")) return JSON.stringify(config);
    if (args.includes("port")) return options.port ?? "127.0.0.1:4182";
    if (args.includes("ps")) {
      if (options.mismatch && args[0] === "compose") return "";
      return options.container ? ids.join("\n") : "";
    }
    if (args[0] === "container") {
      const id = args.at(-1);
      const service = Object.keys(services)[ids.indexOf(id)];
      return JSON.stringify([options.id ?? id, "/" + project + "-" + service + "-1", {
        "com.docker.compose.project": options.project ?? project,
        "com.docker.compose.service": options.service ?? service,
      }, options.state ?? (service === "initialize" ? "exited" : "running"), 0]);
    }
    const [kind, action] = args;
    if (options.fail === action) throw new Error("Docker unavailable");
    if (args.includes("--filter")) return options.label === kind ? "busy" : "";
    if (!options.complete && options.kind !== kind) return "other_project_db";
    const key = kind === "volume" ? "db" : "local";
    if (action === "ls") return project + "_" + key;
    assert.equal(action, "inspect");
    return JSON.stringify(options.labels === undefined ? {
      "com.docker.compose.project": project, ["com.docker.compose." + kind]: key,
    } : options.labels);
  });
}

test("pin local Docker socket, reject remote or ambiguous endpoints before touching resources", () => {
  for (const host of ["unix:///var/run/docker.sock", "npipe:////./pipe/dockerDesktopLinuxEngine"]) {
    assert.equal(localEndpoint({ DOCKER_CONTEXT: "desktop-linux" }, () => host), host);
    assert.equal(localEndpoint({ DOCKER_HOST: host }, assert.fail), host);
    assert.throws(() => localEndpoint({ DOCKER_HOST: host, DOCKER_CONTEXT: "other" }, assert.fail));
  }
  for (const host of ["tcp://localhost:2375", "ssh://remote", "unix:////server", "npipe:////other/pipe/docker",
    "unix:///tmp/docker\nINJECT=1", ""]) {
    assert.throws(() => localEndpoint({}, () => host), /local Docker/);
  }
});

test("container IDs and project/service labels must match before testing or cleanup", () => {
  const ready = { container: true, complete: true };
  for (const phase of ["--check-live", "--check-cleanup"]) {
    inspectProject(phase, ready);
    for (const change of [{ id: "a".repeat(64) }, { mismatch: true }, { project: "other" },
      { service: "other" }, { service: "api" }]) {
      assert.throws(() => inspectProject(phase, { ...ready, ...change }), /container/);
    }
  }
  for (const change of [{ container: false }, { complete: false }, { state: "paused" }, { port: "0.0.0.0:4182" }]) {
    assert.throws(() => inspectProject("--check-live", { ...ready, ...change }), /sandbox/);
  }
});

test("Staff login stops before filling credentials or submitting after a redirect", async () => {
  const login = "http://localhost:4182/login";
  for (const target of ["https://example.invalid/login", login + "?next=x", "http://localhost:4183/login"]) {
    for (const redirectAfter of [0, 1, 2]) {
      let fills = 0;
      const page = {
        url: () => fills === redirectAfter ? target : login,
        getByLabel: () => ({ fill: async () => { fills++; } }),
        getByRole: () => ({ click: assert.fail }),
      };
      await assert.rejects(loginStaff(page, "test-only"), { code: "ERR_ASSERTION" });
      assert.equal(fills, redirectAfter);
    }
  }
});

test("check-in and login support direct submit and login verifies both password visibility states", {
  skip: process.env.N5_SANDBOX_LIVE !== "1",
}, async t => {
  const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || undefined });
  t.after(() => browser.close());
  const page = await browser.newPage();
  for (const [submit, requireToggle] of [["Kiểm tra vé", false], ["Đăng nhập", false], ["Đăng nhập", true]]) {
    const toggle = requireToggle ? '<button type="button">Hiện mật khẩu</button>' : "";
    await page.setContent('<form><label>Mật khẩu<input type="password"></label>' + toggle + `<button>${submit}</button></form>`);
    if (toggle) await page.evaluate(() => {
      const button = document.querySelector('button[type="button"]');
      const field = document.querySelector("input");
      button.addEventListener("click", () => {
        const reveal = field.type === "password";
        field.type = reveal ? "text" : "password";
        button.textContent = reveal ? "Ẩn mật khẩu" : "Hiện mật khẩu";
      });
    });
    await page.locator("input").focus();
    await page.keyboard.press("Tab");
    await checkSubmitFocus(page, submit, { requireToggle });
    assert.ok(await page.locator("button:not([type])").evaluate(el => el === document.activeElement));
  }
});

test("logout selects the exact header action and requires the matching redirect", {
  skip: process.env.N5_SANDBOX_LIVE !== "1",
}, async t => {
  const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || undefined });
  t.after(() => browser.close());
  const page = await browser.newPage();
  const origin = "http://localhost:4182";
  let posts = 0;
  await page.route("**/*", route => {
    const request = route.request();
    if (request.url() === origin + "/api/v1/auth/logout" && request.method() === "POST") {
      posts++;
      return route.fulfill({ status: 200, json: {} });
    }
    if (request.url() === origin + "/operations/check-in") {
      return route.fulfill({ contentType: "text/html", body: "<!doctype html><body></body>" });
    }
    return route.abort();
  });
  for (const mode of ["direct", "closed", "open"]) {
    await page.goto(origin + "/operations/check-in");
    const target = mode === "direct" ? "/login" : "/";
    const before = posts;
    const action = `<button onclick="fetch('/api/v1/auth/logout',{method:'POST'}).then(() =>
      history.pushState(null, '', '${target}'))">Đăng xuất</button>`;
    const menu = '<button aria-expanded="' + (mode === "open") + '" ' +
      `onclick="this.ariaExpanded=String(!this.nextElementSibling.toggleAttribute('hidden'))">Menu tài khoản</button>` +
      '<div id="cinema-account-links"' + (mode === "closed" ? " hidden" : "") + '>' + action + '</div>';
    await page.setContent('<header><button>Thử lại đăng xuất</button>' +
      (mode === "direct" ? action : menu) + '</header><main><button>Đăng xuất</button></main>');
    await logoutStaff(page);
    assert.equal(posts, before + 1);
    assert.equal(page.url(), origin + target);
  }
});

test("Catalog reads only the first report table page for the selected grouping", () => {
  const path = "/operations/reports/sales";
  const base = "http://localhost:4182/api/v1" + path;
  const match = (query, method = "GET", url = base) => matchesRead({
    url: () => url + "?" + query, request: () => ({ method: () => method }),
  }, path, "movie");
  const query = "groupBy=movie&pageSize=12&page=1";
  assert.ok(match(query));
  for (const wrong of ["groupBy=movie&pageSize=100&page=1", "groupBy=cinema&pageSize=12&page=1",
    "groupBy=movie&pageSize=12&page=2", "groupBy=movie&page=1", query + "&pageSize=100"]) {
    assert.equal(match(wrong), false);
  }
  assert.equal(match(query, "POST"), false);
  assert.equal(match(query, "GET", base + "/other"), false);
  assert.equal(match(query, "GET", base.replace("4182", "4183")), false);
});

test("first Tab requires an outline on the focused control", {
  skip: process.env.N5_SANDBOX_LIVE !== "1",
}, async t => {
  const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || undefined });
  t.after(() => browser.close());
  const page = await browser.newPage();
  for (const outline of ["none", "2px solid transparent", "2px solid gold"]) {
    await page.setContent(`<style>button:focus-visible{outline:${outline}}</style><button>Go</button>`);
    if (outline.endsWith("gold")) await focusIndicator(page);
    else await assert.rejects(focusIndicator(page), /visible CSS outline/);
  }
  await page.setContent('<div style="opacity:0"><button style="outline:2px solid blue">Go</button></div>');
  await assert.rejects(focusIndicator(page), /visible CSS outline/);
});

async function catalogPage(t) {
  const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || undefined });
  t.after(() => browser.close());
  return browser.newPage();
}

const liveCatalog = { skip: process.env.N5_SANDBOX_LIVE !== "1" };
const reportData = {
  totals: { cancelledTicketCount: 0, soldSeatCount: 1, capacity: 2 },
  items: [
    { label: "A", netRevenueVnd: 100000, activeTicketCount: 1, occupancyRate: 0.5 },
    { label: "B", netRevenueVnd: 0, activeTicketCount: 0, occupancyRate: 0 },
  ],
};

async function reportPage(t) {
  const page = await catalogPage(t);
  await page.setContent(`
    <p class="report-period">Vé đã hủy 0 · Ghế đã bán / sức chứa 1 / 2</p>
    <table id="report-table"><tbody>
      <tr><td>A</td><td>100.000 ₫</td><td>1</td><td>50%</td></tr>
      <tr><td>B</td><td>0 ₫</td><td>0</td><td>0%</td></tr>
    </tbody></table>`);
  await reportRows(page, reportData);
  return page;
}

test("Catalog checks every sales cell even when the labels match", liveCatalog, async t => {
  const page = await reportPage(t);
  for (const [field, value] of [["netRevenueVnd", 999], ["activeTicketCount", 8], ["occupancyRate", 0.1]]) {
    const changed = structuredClone(reportData);
    changed.items[1][field] = value;
    await assert.rejects(reportRows(page, changed, 250), /toHaveText/);
  }
  await page.locator("tr").last().evaluate(row => row.remove());
  await assert.rejects(reportRows(page, reportData, 250), /toHaveCount/);
});

test("Catalog requires exact sold seats, capacity and cancellations", liveCatalog, async t => {
  const page = await reportPage(t);
  for (const text of ["Vé đã hủy 0 · Ghế đã bán / sức chứa 11 / 20", "Vé đã hủy 1 · Ghế đã bán / sức chứa 1 / 2"]) {
    await page.locator("p").evaluate((p, value) => { p.textContent = value; }, text);
    await assert.rejects(reportRows(page, reportData, 250), /toHaveText/);
  }
});

test("Catalog share requires server-rendered title, heading and Open Graph", liveCatalog, async t => {
  const page = await catalogPage(t);
  const title = 'A & B <C> "D"';
  const encoded = "A &amp; B &lt;C&gt; &quot;D&quot;";
  const html = `<title>${encoded}</title><meta property="og:title" content="${encoded}"><main><h1>${encoded}</h1></main>`;
  const check = body => sharePage(page, {
    url: () => "http://localhost:4182/share/movies/1", status: () => 200,
    headers: () => ({ "content-type": "text/html; charset=utf-8" }), text: async () => body,
  }, "/movies/1", title);
  await check(html);
  for (const bad of [html.replace("og:title", "og:description"), html.replace("h1", "div"),
    html.replace(encoded, "wrong"), "<p>" + title + "</p>"]) {
    await assert.rejects(check(bad), { code: "ERR_ASSERTION" });
  }
});

test("Catalog requires visible chart data and allows a zero series with matching axis ticks", liveCatalog, async t => {
  const page = await catalogPage(t);
  const { items } = reportData;
  const draw = body => page.setContent('<div class="report-chart" style="margin-top:2000px">' +
    '<svg width="200" height="100" class="recharts-surface">' + body + '</svg></div>');
  const bar = '<g class="recharts-bar-rectangle"><rect width="50" height="80"/></g>';
  await draw(bar);
  await visibleChart(page, items);
  assert.ok(await page.evaluate(() => scrollY > 0));
  await page.locator("svg").evaluate(el => { el.style.opacity = "0"; });
  await assert.rejects(visibleChart(page, items), { code: "ERR_ASSERTION" });
  await page.locator("svg").evaluate(el => { el.style.display = "none"; });
  await assert.rejects(visibleChart(page, items, 250), /toBeVisible/);
  for (const body of ["", bar.replace("80", "0"), bar.replace("<rect", '<rect fill="none"'), bar + bar]) {
    await draw(body);
    await assert.rejects(visibleChart(page, items, 250), /Expected rendered sales data/);
  }
  await draw("");
  await assert.rejects(visibleChart(page, [items[1]], 250), /Expected rendered sales data/);
  await draw('<g class="recharts-xAxis-tick-labels"><text class="recharts-cartesian-axis-tick-value" x="10" y="20">B</text></g>');
  await assert.rejects(visibleChart(page, [{ ...items[1], label: "C" }], 250), /Expected rendered sales data/);
  await visibleChart(page, [items[1]]);
  await assert.rejects(visibleChart(page, items, 250), /Expected rendered sales data/);
});

test("axe cannot be reported as passed when disabled", () => {
  assert.match(axeStatus(true), /PASSED/);
  assert.match(axeStatus(false), /SKIPPED/);
  assert.doesNotMatch(axeStatus(false), /PASSED/);
});

test("reject existing project containers, unlabeled names, foreign resources and Docker failures", () => {
  const start = "--preflight";
  const stop = "--check-cleanup";
  inspectProject(start);
  assert.throws(() => inspectProject(start, { container: true }), /existing containers/);
  for (const kind of ["volume", "network"]) {
    assert.throws(() => inspectProject(start, { label: kind }), /existing project/);
    assert.throws(() => inspectProject(start, { kind }), /existing .* name/);
    assert.throws(() => inspectProject(start, { fail: "ls" }), /unavailable/);
    inspectProject(stop, { kind });
    assert.throws(() => inspectProject(stop, { kind, fail: "inspect" }), /unavailable/);
    for (const labels of [null, {}, { "com.docker.compose.project": "another" },
      { "com.docker.compose.project": project, ["com.docker.compose." + kind]: "wrong" }]) {
      assert.throws(() => inspectProject(stop, { kind, labels }), /unverified/);
    }
  }
});

test("diagnostics include status and step without printing raw failure data", () => {
  const marker = "private-test-marker";
  assert.throws(() => expectStatus(503, 429, "check-in response 6"), error => {
    error.message = marker;
    assert.equal(failureSummary(error),
      "Compose acceptance failed at check-in response 6 HTTP expected 429, received 503 (assertion)");
    return true;
  });
  for (const error of [{ name: "TimeoutError", message: marker }, { matcherResult: { actual: marker } },
    new Error(marker)]) assert.ok(!failureSummary(error).includes(marker));
});

for (const ending of ["LF", "CRLF"]) test(ending + " README subshell cleans up on success and failure without touching an existing project", {
  skip: process.platform === "win32" && !process.env.N5_BASH,
}, () => {
  const readme = readFileSync(new URL("../tests/e2e/README.md", import.meta.url), "utf8");
  const source = readme.replace(/\r?\n/g, ending === "LF" ? "\n" : "\r\n");
  const block = source.replaceAll("\r\n", "\n").split("## N5 Compose acceptance")[1].split("```bash")[1].split("```")[0];
  for (const mode of ["pass", "failure", "existing", "startup", "cleanup", "endpoint", "live"]) {
    const result = spawnSync(process.env.N5_BASH || "bash", ["--noprofile", "--norc"], {
      encoding: "utf8",
      input: [
        "mode=" + mode,
        "npm() { :; }; npx() { :; }; mktemp() { echo /fake-tools; }",
        'rm() { echo "clean $*"; }',
        'python3() { if [[ $mode == failure ]]; then return 17; fi; }',
        'node() { if [[ $2 == --preflight && $mode == existing ]]; then return 1; fi;',
        '  if [[ $2 == --endpoint ]]; then [[ $mode != endpoint ]] || return 3; echo unix:///var/run/docker.sock; fi;',
        '  if [[ $2 == --check-live && $mode == live ]]; then return 4; fi;',
        '  if [[ $2 == --check-cleanup && $mode == cleanup ]]; then return 1; fi; }',
        'docker() { [[ $DOCKER_HOST == unix:///var/run/docker.sock && -z ${DOCKER_CONTEXT:-} ]] || return 8;',
        '  case "$*" in',
        '  *" up "*) if [[ $mode == startup ]]; then return 9; fi ;;',
        '  *" down -v") echo "stop $*" ;; esac; }',
        block,
        'status=$?; echo "parent $status"; exit "$status"',
      ].join("\n"),
    });
    const status = { pass: 0, failure: 17, existing: 1, startup: 9, cleanup: 1, endpoint: 3, live: 4 }[mode];
    assert.equal(result.status, status, result.stderr);
    assert.match(result.stdout, /clean -rf -- \/fake-tools\nparent /);
    if (["existing", "cleanup", "endpoint"].includes(mode)) assert.doesNotMatch(result.stdout, /stop /);
    else assert.match(result.stdout, /^stop compose -f compose\.yaml -p n5-accept-\d+-\d+ down -v\nclean /);
  }
});

test("CI uses the README isolation guard before claiming the project and scans both live steps", () => {
  const job = parse(readFileSync(".github/workflows/verify.yml", "utf8")).jobs["compose-acceptance"];
  assert.equal(job.env.N5_SANDBOX_BROWSER, "1");
  assert.equal(job.env.N5_SANDBOX_CONTRACT, "1");
  assert.equal(job.env.N5_SANDBOX_LIVE, "1");
  assert.equal(job.env.COMPOSE_PROJECT_NAME, job.env.N5_ACCEPTANCE_PROJECT);
  const start = job.steps.find(step => step.id === "start").run;
  const readme = readFileSync("tests/e2e/README.md", "utf8").replaceAll("\r\n", "\n");
  const guard = readme.split('export COMPOSE_PROJECT_NAME=')[1].split("\nstarted=1")[0];
  assert.match(readme, /export .*N5_SANDBOX_CONTRACT=1/);
  assert.ok(readme.includes("export N5_SANDBOX_DB=1 N5_CATALOG_UI=1"));
  assert.ok(guard.includes("node scripts/n5-compose-acceptance.mjs --preflight"));
  assert.match(start, /DOCKER_HOST=.*DOCKER_CONTEXT=.*GITHUB_ENV/);
  assert.ok(start.replace(/^printf .*GITHUB_ENV.*\n/m, "").includes('export COMPOSE_PROJECT_NAME=' + guard + '\necho "owned=true" >> "$GITHUB_OUTPUT"\n'));
  assert.ok(start.indexOf("owned=true") < start.indexOf(" up -d"));
  const cleanup = job.steps.at(-1);
  assert.equal(cleanup.if, "always() && steps.start.outputs.owned == 'true'");
  assert.ok(cleanup.run.includes("--check-cleanup && docker compose"));
  assert.ok(cleanup.run.includes('-p "$N5_ACCEPTANCE_PROJECT" down -v'));
  const scanned = job.steps.filter(step => step.run?.includes("scripts/check-artifacts.py --run node "));
  assert.equal(scanned.length, 2);
  assert.match(scanned[0].run, /--check-live\npython3 .*test\/n5-sandbox.test.js/);
  assert.match(readme, /--check-live\npython3 .*test\/n5-sandbox.test.js/);
  assert.ok(scanned[1].run.includes("scripts/n5-compose-acceptance.mjs"));
});
