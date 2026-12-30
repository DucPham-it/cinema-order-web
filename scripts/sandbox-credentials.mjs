// The sandbox runs only on the internal Compose network. Never import host secrets.
import { createPrivateKey, createPublicKey, randomBytes, randomUUID } from "node:crypto";
import { linkSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { composeEnv } from "./lib/test-env.mjs";

// Existing sandbox volumes use this name in their on-disk config.
export const seedPasswordField = "W3_SEED_PASSWORD";

const fields = {
  initialize: [seedPasswordField, "CORE_CREDENTIAL_KEY", "TICKET_SECRET"],
  api: ["JWT_ACCESS_SECRET", "CORE_CREDENTIAL_KEY", "TICKET_SECRET", "CORE_OUTBOX_KEY",
    "CORE_SERVICE_PRIVATE_KEY", "PAYMENT_SERVICE_PUBLIC_KEY", "PAYMENT_WEBHOOK_HMAC_SECRET",
    "CORE_TO_NOTIFICATION_API_KEY", "CORE_TO_PAYMENT_API_KEY", "PAYMENT_TO_CORE_API_KEY"],
  payment: ["CORE_SERVICE_PUBLIC_KEY", "PAYMENT_SERVICE_PRIVATE_KEY", "PAYMENT_WEBHOOK_HMAC_SECRET",
    "CORE_TO_PAYMENT_API_KEY", "PAYMENT_TO_CORE_API_KEY"],
  notification: ["CORE_SERVICE_PUBLIC_KEY", "CORE_TO_NOTIFICATION_API_KEY"],
};

function validKey(name, value) {
  if (typeof value !== "string") return false;
  if (name === "database") return /^[a-f0-9]{64}$/.test(value);
  if (!name.endsWith("_PRIVATE_KEY") && !name.endsWith("_PUBLIC_KEY")) {
    return /^[A-Za-z0-9+/]{43}=$/.test(value) && Buffer.from(value, "base64").toString("base64") === value;
  }
  try {
    const privateKey = name.endsWith("_PRIVATE_KEY");
    const key = privateKey ? createPrivateKey(value) : createPublicKey(value);
    return key.asymmetricKeyType === "ed25519" &&
      key.export({ type: privateKey ? "pkcs8" : "spki", format: "pem" }) === value;
  } catch {
    return false;
  }
}

function exactFields(object, names) {
  if (!object || typeof object !== "object" || Array.isArray(object) ||
      Object.keys(object).length !== names.length || !names.every(name => Object.hasOwn(object, name))) {
    throw new Error("Unexpected or missing sandbox fields");
  }
}

export function serviceFields(service) {
  if (!Object.hasOwn(fields, service)) throw new Error("Unknown sandbox service");
  return fields[service];
}

export function validateConfig(service, config) {
  const names = serviceFields(service);
  exactFields(config, ["DATABASE_URL", ...names]);
  if (typeof config.DATABASE_URL !== "string" ||
      !/^postgresql:\/\/cinema_test:[a-f0-9]{64}@db:5432\/cinema_w2_test$/.test(config.DATABASE_URL) ||
      !names.every(name => validKey(name, config[name]))) throw new Error("Invalid sandbox settings");
}

function validateMaster(keys) {
  const names = [...new Set(["database", ...Object.values(fields).flat()])];
  exactFields(keys, names);
  if (!names.every(name => validKey(name, keys[name]))) throw new Error("Invalid master keys");
  for (const role of ["CORE", "PAYMENT"]) {
    const publicKey = createPublicKey(keys[role + "_SERVICE_PRIVATE_KEY"]);
    if (!publicKey.equals(createPublicKey(keys[role + "_SERVICE_PUBLIC_KEY"]))) {
      throw new Error("Mismatched sandbox signing keys");
    }
  }
}

function read(path) {
  try { return readFileSync(path, "utf8"); }
  catch (error) {
    if (error.code === "ENOENT") return undefined;
    throw error;
  }
}

export function parseSettings(text) {
  try { return JSON.parse(text); }
  catch { throw new Error("Invalid sandbox JSON"); }
}

export function prepare(root) {
  const master = join(root, "master", "keys.json");
  const saved = read(master);
  const password = join(root, "db", "password");
  const files = Object.entries(fields).map(([service, names]) =>
    ({ service, names, file: join(root, service, "env.json") }));
  if (saved === undefined && [password, ...files.map(item => item.file)].some(path => read(path) !== undefined)) {
    throw new Error("Missing sandbox master. Restore matching volumes before starting.");
  }
  let keys;
  if (saved === undefined) {
    const { TEST_SEED_PASSWORD, ...serviceKeys } = composeEnv();
    keys = { [seedPasswordField]: TEST_SEED_PASSWORD, ...serviceKeys, database: randomBytes(32).toString("hex") };
  } else {
    keys = parseSettings(saved);
  }
  validateMaster(keys);

  // Validate every output before writing. Never rotate existing files on startup.
  const outputs = [[master, saved ?? JSON.stringify(keys), 0o600], [password, keys.database, 0o644]];
  for (const { service, names, file } of files) {
    const config = { DATABASE_URL: "postgresql://cinema_test:" + keys.database + "@db:5432/cinema_w2_test" };
    for (const name of names) config[name] = keys[name];
    validateConfig(service, config);
    outputs.push([file, JSON.stringify(config), 0o600]);
  }
  const pending = outputs.filter(([file, value]) => {
    const previous = read(file);
    if (previous === undefined) return true;
    if (previous !== value) throw new Error("Sandbox volumes disagree. Restore matching volumes.");
    return false;
  });
  // Stage on each target volume. Publish master first so a retry can safely
  // complete an interrupted first start. linkSync refuses to replace a race winner.
  const staged = [];
  try {
    for (const [file, value, mode] of pending) {
      const temp = file + "." + randomUUID();
      staged.push([temp, file]);
      writeFileSync(temp, value, { mode, flag: "wx" });
    }
    for (const [temp, file] of staged) linkSync(temp, file);
  } finally {
    for (const [temp] of staged) {
      try { unlinkSync(temp); } catch (error) { if (error.code !== "ENOENT") throw error; }
    }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) prepare("/sandbox");
