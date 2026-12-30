import test from "node:test";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import { bundleContainsSecret, hasPrivateFrontendVariable } from "../scripts/lib/secret-hygiene.mjs";

test("only configured eight-character check-in codes bypass the normal length threshold", () => {
  const code = "ABCD2345";
  const bundle = `const ticket = '${code}'`;
  assert.equal(bundleContainsSecret(bundle, [], { checkInCodes: ["", undefined, code] }), true);
  assert.equal(bundleContainsSecret(bundle, [], { checkInCodes: ["ABCD2346"] }), false);
  assert.equal(bundleContainsSecret(bundle, [code], { checkInCodes: ["", undefined] }), false);
});

test("detects configured seed passwords below the generic twelve-character threshold", () => {
  for (const length of [8, 9, 10, 11, 12]) {
    const password = "fixture-seed".slice(0, length);
    const bundle = `const leaked = '${password}'`;
    assert.equal(bundleContainsSecret(bundle, [], { seedPasswords: [undefined, "", password] }), true);
    assert.equal(bundleContainsSecret(bundle, [], { seedPasswords: [password + "x"] }), false);
  }
  assert.equal(bundleContainsSecret("fixture", [], { seedPasswords: ["fixture"] }), false);
});

test("CLI blocks demo and test seed passwords in bundles without printing them", t => {
  const cwd = mkdtempSync(join(tmpdir(), "seed-secret-scan-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const env = { ...process.env };
  for (const key of Object.keys(env))
    if (/^(GIT_|VITE_|TEST_SEED_PASSWORD$|W3_SEED_PASSWORD$|DEMO_SEED_PASSWORD$)/i.test(key)) delete env[key];
  execFileSync("git", ["init", "-q"], { cwd, env });
  writeFileSync(join(cwd, ".gitignore"), ".env.local\napps/web/dist/\n");
  writeFileSync(join(cwd, ".env.example"),
    "CORE_CREDENTIAL_KEY=\nCORE_OUTBOX_KEY=\nTICKET_SECRET=\nJWT_ACCESS_SECRET=\n");
  const assets = join(cwd, "apps/web/dist/assets");
  mkdirSync(assets, { recursive: true });
  const scanner = fileURLToPath(new URL("../scripts/check-secrets.mjs", import.meta.url));
  const marker = "N5!a2Z@8";
  const bundle = join(assets, "client.js");
  const scan = (settings, expected, secret = marker) => {
    const result = spawnSync(process.execPath, [scanner], { cwd, env: { ...env, ...settings }, encoding: "utf8" });
    assert.equal(result.status, expected);
    const output = result.stdout + result.stderr;
    assert.ok(!output.includes(secret) && !output.includes(JSON.stringify(secret).slice(1, -1)));
    if (expected) assert.match(result.stderr, /server credential in bundle/);
  };
  writeFileSync(bundle, "const name = 'DEMO_SEED_PASSWORD';");
  scan({ DEMO_SEED_PASSWORD: marker }, 0);
  writeFileSync(bundle, JSON.stringify(marker));
  scan({ DEMO_SEED_PASSWORD: "different" }, 0);
  scan({ TEST_SEED_PASSWORD: marker }, 1);
  scan({ W3_SEED_PASSWORD: marker }, 1);
  scan({ DEMO_SEED_PASSWORD: marker, TEST_SEED_PASSWORD: "different" }, 1);
  for (const dir of [".", "apps/web"]) {
    const file = join(cwd, dir, ".env.local");
    writeFileSync(file, "DEMO_SEED_PASSWORD=" + marker);
    scan({}, 1);
    rmSync(file);
  }
  const escaped = 'demo"\\\\secret';
  writeFileSync(bundle, JSON.stringify(escaped));
  scan({ DEMO_SEED_PASSWORD: escaped }, 1, escaped);
});

test("bundle checks catch known backend values and private VITE names without relying only on token prefixes", () => {
  const synthetic = "synthetic-backend-value-123";
  assert.equal(bundleContainsSecret(`const leaked = '${synthetic}'`, [synthetic]), true);
  assert.equal(bundleContainsSecret("const publicOrigin = '/api/v1'", [synthetic]), false);
  assert.equal(bundleContainsSecret("postgresql://fixture:fixture@db/test"), true);
  assert.equal(hasPrivateFrontendVariable({ VITE_API_BASE_URL: "/api/v1", VITE_DATA_SOURCE: "mock" }), false);
  assert.equal(hasPrivateFrontendVariable({ VITE_CORE_CREDENTIAL_SECRET: "fixture" }), true);
  assert.equal(hasPrivateFrontendVariable({ VITE_RESEND_API_KEY: "fixture" }), true);
  for (const key of ["VITE_SUPABASE_SERVICE_ROLE_KEY", "VITE_CORE_CREDENTIAL_KEY", "VITE_CORE_OUTBOX_KEY", "VITE_TEST_SEED_PASSWORD", "VITE_DEMO_SEED_PASSWORD", "VITE_E2E_CHECK_IN_CODE", "VITE_W3_SEED_PASSWORD", "VITE_W3_N2_CHECK_IN_CODE"])
    assert.equal(hasPrivateFrontendVariable({ [key]: "fixture" }), true);
});

test("allows only boolean strings for the public image optimization flag", () => {
  for (const VITE_VERCEL_IMAGE_OPTIMIZATION of ["true", "false"]) {
    assert.equal(hasPrivateFrontendVariable({ VITE_VERCEL_IMAGE_OPTIMIZATION }), false);
  }
  for (const VITE_VERCEL_IMAGE_OPTIMIZATION of ["", "fixture", "TRUE", "true "]) {
    assert.equal(hasPrivateFrontendVariable({ VITE_VERCEL_IMAGE_OPTIMIZATION }), true);
  }
});

test("allows the public seat WebSocket endpoint and rejects embedded credentials", () => {
  for (const VITE_SEAT_WS_URL of ["", "ws://localhost:3000/ws/seats", "wss://cinema.onrender.com/ws/seats"]) {
    assert.equal(hasPrivateFrontendVariable({ VITE_SEAT_WS_URL }), false);
  }
  for (const VITE_SEAT_WS_URL of [
    "wss://demo:password@cinema.onrender.com/ws/seats",
    "wss://cinema.onrender.com/ws/seats?token=fixture",
    "wss://cinema.onrender.com/ws/seats#fixture",
  ]) {
    assert.equal(hasPrivateFrontendVariable({ VITE_SEAT_WS_URL }), true);
  }
});
test("allows public Google client ID but rejects Google secrets", () => {
  assert.equal(
    hasPrivateFrontendVariable({
      VITE_GOOGLE_CLIENT_ID: "example.apps.googleusercontent.com",
    }),
    false,
  );

  for (const key of [
    "VITE_GOOGLE_CLIENT_SECRET",
    "VITE_GOOGLE_ACCESS_TOKEN",
    "VITE_GOOGLE_REFRESH_TOKEN",
    "VITE_GOOGLE_ID_TOKEN",
    "VITE_GOOGLE_PRIVATE_KEY",
  ]) {
    assert.equal(
      hasPrivateFrontendVariable({ [key]: "fixture" }),
      true,
    );
  }
});
