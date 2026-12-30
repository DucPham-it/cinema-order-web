import { readFileSync } from "node:fs";
import { parseSettings, seedPasswordField, serviceFields, validateConfig } from "./sandbox-credentials.mjs";

if (process.env.NODE_ENV !== "test") throw new Error("Expected isolated local stack");
const service = process.env.SANDBOX_SERVICE;
const allowed = serviceFields(service);
const config = parseSettings(readFileSync("/sandbox/" + service + "/env.json", "utf8"));
validateConfig(service, config);
for (const name of ["DATABASE_URL", ...allowed]) process.env[name === seedPasswordField ? "TEST_SEED_PASSWORD" : name] = config[name];
