// Disposable local demo. Keep the existing developer volume and test project separate.
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { lstatSync, readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { isDeepStrictEqual as same } from "node:util";
import { parse } from "yaml";
import { composeEnv } from "./lib/test-env.mjs";

// Keep the ownership labels and lock name used by existing demo stacks.
const project = "cinema-demo";
const roles = { api: "core", payment: "payment", notification: "notification" };
const defaults = ["database/migrate-demo.mjs", "database/seed-demo.mjs"];

export function demoModel(runners = defaults) {
  const model = parse(readFileSync("compose.integration.yaml", "utf8"), { merge: true });
  delete model["x-backend"];
  model.name = project;
  const { db, initialize, web, mailpit } = model.services;
  const origin = "http://localhost:4181";
  const password = () => randomBytes(24).toString("hex");
  const uri = (user, pass) => "postgresql://" + user + ":" + pass + "@db:5432/cinema_demo";
  const owner = password();
  db.environment = { POSTGRES_DB: "cinema_demo", POSTGRES_USER: "demo_owner", POSTGRES_PASSWORD: owner };
  db.healthcheck.test = ["CMD", "pg_isready", "-h", "127.0.0.1", "-U", "demo_owner", "-d", "cinema_demo"];
  if (runners.length !== 2 || !runners.every((p, i) =>
    /^database\/[a-z0-9-]+-demo\.mjs$/.test(p) && p.startsWith(i ? "database/seed-" : "database/migrate-"))) {
    throw new Error("Expected dedicated demo runners");
  }
  // Both paths are restricted to the literal filename alphabet above.
  initialize.command = ["sh", "-ec", "node " + runners[0] + " && node " + runners[1]];
  initialize.environment = {
    NODE_ENV: "development", DATABASE_URL: uri("demo_owner", owner),
    CORE_CREDENTIAL_KEY: "${CORE_CREDENTIAL_KEY}", TICKET_SECRET: "${TICKET_SECRET}",
    DEMO_SEED_PASSWORD: "${DEMO_SEED_PASSWORD}",
  };
  for (const [name, role] of Object.entries(roles)) {
    const env = model.services[name].environment;
    const pass = password();
    initialize.environment[role.toUpperCase() + "_DB_PASSWORD"] = pass;
    env.NODE_ENV = "development";
    env.DATABASE_URL = uri("cinema_" + role + "_app", pass);
  }
  model.services.api.environment.WEB_ORIGIN = origin;
  model.services.notification.environment.MAIL_ACTION_ORIGIN = origin;
  web.ports = ["127.0.0.1:4181:80"];
  mailpit.ports = ["127.0.0.1:8027:8025"];
  for (const service of Object.values(model.services)) service.labels = { "cinema.n5.demo": "disposable" };
  return model;
}

export function validateDemo(model) {
  const { name, services: s, networks } = model;
  const expected = ["db", "initialize", ...Object.keys(roles), "web", "mailpit"];
  if (name !== project || !same(Object.keys(model).sort(), ["name", "networks", "services"]) ||
      !same(networks, { local: {}, test: { internal: true } }) ||
      !same(Object.keys(s).sort(), expected.sort()) || s.db.image !== "postgres:17" ||
      !same(s.db.tmpfs, ["/var/lib/postgresql/data"])) throw new Error("Invalid demo topology");

  const ports = { web: ["127.0.0.1:4181:80"], mailpit: ["127.0.0.1:8027:8025"] };
  for (const [key, service] of Object.entries(s)) {
    const shared = key === "notification";
    const expectedNetworks = shared ? undefined : ports[key] ? ["test", "local"] : ["test"];
    if (service.labels?.["cinema.n5.demo"] !== "disposable" || !same(service.networks, expectedNetworks) || !same(service.ports, ports[key]) ||
        service.network_mode !== (shared ? "service:api" : undefined) ||
        service.volumes || service.volumes_from || (key !== "db" && service.tmpfs) ||
        service.privileged || service.extends || service.env_file)
      throw new Error("Invalid demo isolation: " + key);
  }
  const owner = s.db?.environment?.POSTGRES_PASSWORD;
  if (!owner || s.initialize?.environment?.DATABASE_URL !== "postgresql://demo_owner:" + owner + "@db:5432/cinema_demo" ||
      s.db.environment.POSTGRES_DB !== "cinema_demo" || s.db.environment.POSTGRES_USER !== "demo_owner" ||
      !s.db.healthcheck?.test || s.initialize?.depends_on?.db?.condition !== "service_healthy") throw new Error("Invalid demo isolation");
  const credentials = [owner, ...Object.values(roles).map(role =>
    s.initialize.environment[role.toUpperCase() + "_DB_PASSWORD"])];
  if (new Set(credentials).size !== credentials.length ||
      credentials.some(value => typeof value !== "string" || !/^[0-9a-f]{48}$/.test(value))) {
    throw new Error("Invalid demo role credentials");
  }
  for (const [service, role] of Object.entries(roles)) {
    const app = s[service];
    // readConfig prioritizes a service-specific URL over DATABASE_URL.
    if (Object.keys(app.environment ?? {}).some(key => key.endsWith("_DATABASE_URL"))) {
      throw new Error("Invalid demo database override: " + service);
    }
    if (!app?.healthcheck?.test || s.web.depends_on?.[service]?.condition !== "service_healthy" ||
        (service !== "notification" && app.depends_on?.initialize?.condition !== "service_completed_successfully") ||
        app.environment.DATABASE_URL !== "postgresql://cinema_" + role + "_app:" +
          s.initialize.environment[role.toUpperCase() + "_DB_PASSWORD"] + "@db:5432/cinema_demo")
      throw new Error("Invalid demo service: " + service);
  }
}

// Resolve the active context once, then pin all project commands to the same local endpoint.
function localEndpoint(env, docker) {
  if (env.DOCKER_HOST && env.DOCKER_CONTEXT) return null;
  const host = env.DOCKER_HOST || docker(["context", "inspect", "--format",
    "{{.Endpoints.docker.Host}}"]).replace(/\r?\n$/, "");
  if (/^unix:\/\/\/(?!\/)[^\r\n?#\0]+$/.test(host) ||
      /^npipe:\/\/\/\/\.\/pipe\/[a-z0-9_.-]+$/i.test(host)) return host;
  return null;
}

// Inject the process boundary so regression tests never need a live Docker project.
export function runDemo(action, source, exec = execFileSync, stat = lstatSync) {
  try {
    if (!["check", "up", "down"].includes(action)) return false;
    const runners = action === "down" ? defaults : [
      source.DEMO_MIGRATE_SCRIPT || defaults[0], source.DEMO_SEED_SCRIPT || defaults[1],
    ];
    const model = demoModel(runners);
    validateDemo(model);
    const password = source.DEMO_SEED_PASSWORD || "";
    if (action === "up" && (!runners.every(p => stat(p, { throwIfNoEntry: false })?.isFile()) ||
        Array.from(password).length < 8 || !password.trim() || Buffer.byteLength(password) > 72)) return false;

    const env = { ...source, ...composeEnv(), DEMO_SEED_PASSWORD: password, COMPOSE_REMOVE_ORPHANS: "0" };
    const docker = (args, input) => exec("docker", args, { input, env, encoding: "utf8", stdio: "pipe" });
    const compose = (...args) => docker(["compose", "-p", project, "-f", "-", ...args], JSON.stringify(model));
    if (action === "check") {
      compose("config", "--quiet");
      return true;
    }
    const endpoint = localEndpoint(env, docker);
    if (!endpoint) return false;
    delete env.DOCKER_CONTEXT;
    env.DOCKER_HOST = endpoint;
    if (action === "up") compose("config", "--quiet");

    // Docker reserves container names atomically, even across worktrees and socket aliases.
    // Never start this container or tag it as a Compose service. Release by immutable ID only.
    const lock = docker(["create", "--name", project + "-n5-lock", "--network", "none",
      "--label", "cinema.n5.lock=" + project, "--tmpfs", "/var/lib/postgresql/data",
      model.services.db.image, "true"]).trim();
    if (!/^[a-f0-9]{64}$/.test(lock)) return false;
    try {
      // Include stopped containers and orphans, including ones outside this Compose file.
      const labels = docker(["ps", "-a", "--filter", "label=com.docker.compose.project=" + project,
        "--format", 'owner={{json (.Label "cinema.n5.demo")}}']).replace(/\r?\n$/, "");
      if (action === "up") {
        if (labels) return false;
        compose("up", "--build", "--wait", "--wait-timeout", "180");
      } else {
        if (!labels || labels.split(/\r?\n/).some(line => line !== 'owner="disposable"')) return false;
        compose("down");
      }
      return true;
    } finally {
      docker(["rm", "-v", lock]);
    }
  } catch {
    // Child-process errors can include rendered environment values.
    return false;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const action = process.argv[2] ?? "check";
  if (runDemo(action, process.env)) {
    console.log(action === "check" ? "PASS demo configuration only" : "Demo " + action + " completed");
  } else {
    console.error("Demo stopped. Check Docker, cinema-demo-n5-lock, project ownership, dedicated demo runners and seed password.");
    process.exitCode = 1;
  }
}
