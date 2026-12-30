import { execFileSync } from "node:child_process";
import { readFileSync, existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { parseEnv } from "node:util";
import { bundleContainsSecret, hasPrivateFrontendVariable } from "./lib/secret-hygiene.mjs";

// Targeted secret hygiene, not a full security audit. Never print matched values.
const files = execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard", "-z"], { encoding: "utf8" }).split("\0").filter(Boolean);
const findings = [];
for (const path of files) {
  if (/(^|\/)\.env(?:\..+)?$/.test(path) && !path.endsWith(".example")) findings.push(`${path}: tracked environment file`);
  if (!existsSync(path) || /\.(png|jpg|jpeg|gif|ico|woff2?|pdf)$/.test(path)) continue;
  const content = readFileSync(path, "utf8");
  if (/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/.test(content)) findings.push(`${path}: private key`);
  if (/\b(?:ghp_[A-Za-z0-9]{36}|github_pat_[A-Za-z0-9_]{60,}|sk_live_[A-Za-z0-9]{20,})\b/.test(content)) findings.push(`${path}: credential pattern`);
}
const privateNames = ["CORE_CREDENTIAL_KEY", "TICKET_SECRET", "CORE_OUTBOX_KEY", "JWT_ACCESS_SECRET", "CORE_TO_PAYMENT_API_KEY", "CORE_TO_NOTIFICATION_API_KEY", "PAYMENT_TO_CORE_API_KEY", "PAYMENT_WEBHOOK_HMAC_SECRET", "RESEND_API_KEY", "SMTP_PASS", "CORE_SERVICE_PRIVATE_KEY"];
const placeholders = parseEnv(readFileSync(".env.example", "utf8"));
for (const name of ["CORE_CREDENTIAL_KEY", "CORE_OUTBOX_KEY", "TICKET_SECRET", "JWT_ACCESS_SECRET"]) {
  if (placeholders[name] !== "") findings.push(`.env.example: expected empty placeholder for ${name}`);
}
const sources = [process.env];
// Read local config to compare values in memory only. Never log or save them.
for (const file of readdirSync(".").filter(file => /^\.env(?:\..+)?$/.test(file) && !file.endsWith(".example"))) sources.push(parseEnv(readFileSync(file, "utf8")));
for (const file of readdirSync("apps/web").filter(file => /^\.env(?:\..+)?$/.test(file))) {
  const values = parseEnv(readFileSync(join("apps/web", file), "utf8"));
  if (!file.endsWith(".example")) sources.push(values);
  if (hasPrivateFrontendVariable(values)) findings.push(`apps/web/${file}: private variable exposed with VITE_ prefix`);
}
if (hasPrivateFrontendVariable(process.env)) findings.push("process environment: private variable exposed with VITE_ prefix");
const knownValues = sources.flatMap(source => privateNames.map(name => source[name])).filter(Boolean);
// JS strings and source maps may escape quotes and backslashes in a configured password.
const seedPasswords = sources.flatMap(source => [source.TEST_SEED_PASSWORD, source.W3_SEED_PASSWORD, source.DEMO_SEED_PASSWORD])
  .filter(value => value?.length >= 8)
  .flatMap(value => [value, JSON.stringify(value).slice(1, -1)]);
const testCredentials = {
  checkInCodes: sources.flatMap(source => [source.E2E_CHECK_IN_CODE, source.W3_N2_CHECK_IN_CODE]).filter(Boolean),
  seedPasswords: [...new Set(seedPasswords)],
};
function inspectBundle(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) inspectBundle(path);
    else if (/\.(html|js|css|map)$/.test(entry.name) && bundleContainsSecret(readFileSync(path, "utf8"), knownValues, testCredentials)) findings.push(`${path}: server credential in bundle`);
  }
}
if (existsSync("apps/web/dist")) inspectBundle("apps/web/dist");
if (findings.length) { console.error(findings.join("\n")); process.exitCode = 1; }
else console.log("PASS targeted tracked-file/bundle secret checks (does not verify cloud configuration).");
