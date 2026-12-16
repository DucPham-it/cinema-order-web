import test from "node:test";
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

test("bundle checks catch known backend values and private VITE names without relying only on token prefixes", () => {
  const synthetic = "synthetic-backend-value-123";
  assert.equal(bundleContainsSecret(`const leaked = '${synthetic}'`, [synthetic]), true);
  assert.equal(bundleContainsSecret("const publicOrigin = '/api/v1'", [synthetic]), false);
  assert.equal(bundleContainsSecret("postgresql://fixture:fixture@db/test"), true);
  assert.equal(hasPrivateFrontendVariable({ VITE_API_BASE_URL: "/api/v1", VITE_DATA_SOURCE: "mock" }), false);
  assert.equal(hasPrivateFrontendVariable({ VITE_CORE_CREDENTIAL_SECRET: "fixture" }), true);
  assert.equal(hasPrivateFrontendVariable({ VITE_RESEND_API_KEY: "fixture" }), true);
  for (const key of ["VITE_SUPABASE_SERVICE_ROLE_KEY", "VITE_CORE_CREDENTIAL_KEY", "VITE_CORE_OUTBOX_KEY", "VITE_W3_SEED_PASSWORD", "VITE_W3_N2_CHECK_IN_CODE"])
    assert.equal(hasPrivateFrontendVariable({ [key]: "fixture" }), true);
});
