import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import test from "node:test";
import { chromium } from "@playwright/test";
import { checkFieldError, handleCheckIn, validRetryAfter } from "../scripts/n5-compose-acceptance.mjs";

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

test("README subshell cleans up on success and failure without touching an existing project", {
  skip: process.platform === "win32" && !process.env.N5_BASH,
}, () => {
  const readme = readFileSync(new URL("../tests/e2e/README.md", import.meta.url), "utf8");
  const block = readme.split("## N5 Compose acceptance")[1].split("```bash")[1].split("```")[0];
  for (const mode of ["pass", "failure", "existing", "startup"]) {
    const result = spawnSync(process.env.N5_BASH || "bash", ["--noprofile", "--norc"], {
      encoding: "utf8",
      input: [
        "mode=" + mode,
        "npm() { :; }; npx() { :; }; mktemp() { echo /fake-tools; }",
        'rm() { echo "clean $*"; }',
        'python3() { if [[ $mode == failure ]]; then return 17; fi; }',
        'docker() { case "$*" in',
        '  *" ps -aq") if [[ $mode == existing ]]; then echo busy; fi ;;',
        '  *" up "*) if [[ $mode == startup ]]; then return 9; fi ;;',
        '  *" down -v") echo "stop $*" ;; esac; }',
        block,
        'status=$?; echo "parent $status"; exit "$status"',
      ].join("\n"),
    });
    const status = { pass: 0, failure: 17, existing: 1, startup: 9 }[mode];
    assert.equal(result.status, status, result.stderr);
    assert.match(result.stdout, /clean -rf -- \/fake-tools\nparent /);
    if (mode === "existing") assert.doesNotMatch(result.stdout, /stop /);
    else assert.match(result.stdout, /^stop compose -f compose\.yaml -p n5-accept-\d+-\d+ down -v\nclean /);
  }
});
