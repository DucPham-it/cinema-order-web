import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import test from "node:test";
import { parse } from "yaml";
import { chromium } from "@playwright/test";
import { checkResources, expectStatus, failureSummary, checkFieldError, handleCheckIn, validRetryAfter } from "../scripts/n5-compose-acceptance.mjs";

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
  const config = { name: project, volumes: { db: { name: project + "_db" } },
    networks: { local: { name: project + "_local" } } };
  checkResources(project, phase, (...args) => {
    if (args.includes("config")) return JSON.stringify(config);
    if (args.includes("ps")) return options.container ? "busy" : "";
    const [kind, action] = args;
    if (options.fail === action) throw new Error("Docker unavailable");
    if (args.includes("--filter")) return options.label === kind ? "busy" : "";
    if (options.kind !== kind) return "other_project_db";
    const key = kind === "volume" ? "db" : "local";
    if (action === "ls") return project + "_" + key;
    assert.equal(action, "inspect");
    return JSON.stringify(options.labels === undefined ? {
      "com.docker.compose.project": project, ["com.docker.compose." + kind]: key,
    } : options.labels);
  });
}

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
  for (const mode of ["pass", "failure", "existing", "startup", "cleanup"]) {
    const result = spawnSync(process.env.N5_BASH || "bash", ["--noprofile", "--norc"], {
      encoding: "utf8",
      input: [
        "mode=" + mode,
        "npm() { :; }; npx() { :; }; mktemp() { echo /fake-tools; }",
        'rm() { echo "clean $*"; }',
        'python3() { if [[ $mode == failure ]]; then return 17; fi; }',
        'node() { if [[ $2 == --preflight && $mode == existing ]]; then return 1; fi;',
        '  if [[ $2 == --check-cleanup && $mode == cleanup ]]; then return 1; fi; }',
        'docker() { case "$*" in',
        '  *" up "*) if [[ $mode == startup ]]; then return 9; fi ;;',
        '  *" down -v") echo "stop $*" ;; esac; }',
        block,
        'status=$?; echo "parent $status"; exit "$status"',
      ].join("\n"),
    });
    const status = { pass: 0, failure: 17, existing: 1, startup: 9, cleanup: 1 }[mode];
    assert.equal(result.status, status, result.stderr);
    assert.match(result.stdout, /clean -rf -- \/fake-tools\nparent /);
    if (["existing", "cleanup"].includes(mode)) assert.doesNotMatch(result.stdout, /stop /);
    else assert.match(result.stdout, /^stop compose -f compose\.yaml -p n5-accept-\d+-\d+ down -v\nclean /);
  }
});

test("CI uses the README isolation guard before claiming the project and scans both live steps", () => {
  const job = parse(readFileSync(".github/workflows/verify.yml", "utf8")).jobs["compose-acceptance"];
  assert.equal(job.env.N5_SANDBOX_BROWSER, "1");
  assert.equal(job.env.N5_SANDBOX_LIVE, "1");
  assert.equal(job.env.COMPOSE_PROJECT_NAME, job.env.N5_ACCEPTANCE_PROJECT);
  const start = job.steps.find(step => step.id === "start").run;
  const readme = readFileSync("tests/e2e/README.md", "utf8").replaceAll("\r\n", "\n");
  const guard = readme.split('export COMPOSE_PROJECT_NAME=')[1].split("\nstarted=1")[0];
  assert.ok(guard.includes("node scripts/n5-compose-acceptance.mjs --preflight"));
  assert.ok(start.includes('export COMPOSE_PROJECT_NAME=' + guard + '\necho "owned=true" >> "$GITHUB_OUTPUT"\n'));
  assert.ok(start.indexOf("owned=true") < start.indexOf(" up -d"));
  const cleanup = job.steps.at(-1);
  assert.equal(cleanup.if, "always() && steps.start.outputs.owned == 'true'");
  assert.ok(cleanup.run.includes("--check-cleanup && docker compose"));
  assert.ok(cleanup.run.includes('-p "$N5_ACCEPTANCE_PROJECT" down -v'));
  const scanned = job.steps.filter(step => step.run?.includes("scripts/check-artifacts.py --run node "));
  assert.equal(scanned.length, 2);
  assert.ok(scanned[0].run.includes("test/n5-sandbox.test.js"));
  assert.ok(scanned[1].run.includes("scripts/n5-compose-acceptance.mjs"));
});
