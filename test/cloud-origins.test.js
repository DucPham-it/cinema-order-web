import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parse } from "yaml";
import { blueprint, checkOrigins } from "../scripts/cloud-smoke.mjs";
import { createVercelConfig } from "../apps/web/vercel-config.mjs";

const env = {
  CORE_ORIGIN: "https://core-demo.onrender.com", PAYMENT_ORIGIN: "https://payment-demo.onrender.com",
  NOTIFICATION_ORIGIN: "https://notification-demo.onrender.com", WEB_ORIGIN: "https://cinema-demo.vercel.app",
};
const config = createVercelConfig(env.CORE_ORIGIN);

test("Vercel SPA fallback excludes the retired URL while preserving movie links", () => {
  const fallback = config.rewrites.find(rule => rule.destination === "/index.html");
  const matches = new RegExp(`^${fallback.source}$`);
  for (const path of ["/share", "/share/", "/share/movies/example", "/Share/movies/example"]) {
    assert.ok(!matches.test(path), path);
  }
  for (const path of ["/", "/movies/example", "/login", "/shareholder"]) {
    assert.ok(matches.test(path), path);
  }
});

test("offline origin checks share the HTTP gate and reject inconsistent deployment settings", () => {
  assert.deepEqual(checkOrigins(env, config), [env.CORE_ORIGIN, env.PAYMENT_ORIGIN, env.NOTIFICATION_ORIGIN, env.WEB_ORIGIN]);
  for (const patch of [
    { CORE_BASE_URL: env.PAYMENT_ORIGIN }, { NOTIFICATION_BASE_URL: env.NOTIFICATION_ORIGIN },
    { MAIL_ACTION_ORIGIN: env.CORE_ORIGIN }, { PAYMENT_BASE_URL: env.PAYMENT_ORIGIN + "/wrong" },
    { WEB_ORIGIN: undefined }, { WEB_ORIGIN: "https://.vercel.app" },
    { PAYMENT_ORIGIN: env.NOTIFICATION_ORIGIN }, { CORE_ORIGIN: env.CORE_ORIGIN + "/api/v1" },
    { CORE_ORIGIN: "https://other.onrender.com" }, { NOTIFICATION_ORIGIN: "http://private.onrender.com" },
    { VITE_DATA_SOURCE: "mock" },
  ]) assert.throws(() => checkOrigins({ ...env, ...patch }, config));
  for (const [index, destination] of [[0, env.CORE_ORIGIN + "/x/../api/v1/:path*"],
    [1, env.PAYMENT_ORIGIN + "/benchmark/ssr/:path*"], [2, "/index.html"], [3, "/login"]]) {
    const copy = structuredClone(config);
    copy.rewrites[index].destination = destination;
    assert.throws(() => checkOrigins(env, copy));
  }
});

test("all three Render services must use the demo plan and lockfile build", () => {
  const original = parse(readFileSync("render.yaml", "utf8"));
  for (const index of [0, 1, 2]) for (const key of ["plan", "buildCommand"]) {
    const copy = structuredClone(original);
    delete copy.services[index][key];
    assert.equal(blueprint(copy), false);
  }
});

test("optional WebSocket preflight requires WSS on the same Core origin", () => {
  assert.doesNotThrow(() => checkOrigins({ ...env, VITE_SEAT_WS_URL: "wss://core-demo.onrender.com/ws/seats" }, config));
  for (const VITE_SEAT_WS_URL of [
    "ws://core-demo.onrender.com/ws/seats",
    "wss://payment-demo.onrender.com/ws/seats",
    "wss://core-demo.onrender.com/ws/seats?showtimeId=fixture",
  ]) assert.throws(() => checkOrigins({ ...env, VITE_SEAT_WS_URL }, config));
});

test("service base URLs accept backend trailing slashes without relaxing origin checks", () => {
  for (const suffix of ["", "/", "/api/v1", "/api/v1/", "/api/v1//"]) {
    assert.doesNotThrow(() => checkOrigins({ ...env,
      CORE_BASE_URL: env.CORE_ORIGIN + suffix, PAYMENT_BASE_URL: env.PAYMENT_ORIGIN + suffix,
      NOTIFICATION_BASE_URL: env.NOTIFICATION_ORIGIN + "/api/v1/",
    }, config));
  }
  for (const patch of [
    { MAIL_ACTION_ORIGIN: env.WEB_ORIGIN + "/" }, { WEB_ORIGIN: env.WEB_ORIGIN + "/" },
    { NOTIFICATION_BASE_URL: env.NOTIFICATION_ORIGIN + "/api/v1//" },
    { PAYMENT_BASE_URL: env.CORE_ORIGIN + "/" }, { CORE_BASE_URL: env.CORE_ORIGIN + "/wrong/" },
    { CORE_BASE_URL: env.CORE_ORIGIN + "/x/../api/v1/" }, { CORE_BASE_URL: env.CORE_ORIGIN + "/?q=/" },
    { PAYMENT_BASE_URL: env.PAYMENT_ORIGIN + "/api/v1/#" },
  ]) assert.throws(() => checkOrigins({ ...env, ...patch }, config));
});

test("build-time proxy origin must match the smoke target", () => {
  const valid = { ...env, CORE_API_ORIGIN: env.CORE_ORIGIN };
  assert.deepEqual(checkOrigins(valid), checkOrigins(env, config));
  for (const CORE_API_ORIGIN of [undefined, "", "http://core-demo.onrender.com",
    env.CORE_ORIGIN + "/", env.CORE_ORIGIN + "/api/v1", env.PAYMENT_ORIGIN]) {
    assert.throws(() => checkOrigins({ ...env, CORE_API_ORIGIN }));
  }
});
