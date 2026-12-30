import { readFileSync } from "node:fs";
import { basename } from "node:path";
import { pathToFileURL } from "node:url";
import { isDeepStrictEqual } from "node:util";
import { collectAuthEvidence, collectEvidence } from "./compose-e2e-check.mjs";

const clockSkewMs = 5 * 60 * 1000;

function parseSnapshot(raw) {
  // Let JSON.parse validate the grammar. Inspect the original tokens as well:
  // the parsed object already lost any earlier occurrence of a repeated key.
  const snapshot = JSON.parse(raw);
  const scopes = [];
  for (const [token, key] of raw.matchAll(/("(?:[^"\\]|\\.)*")\s*:?|[{}]/g)) {
    if (token === "{") scopes.push(new Set());
    else if (token === "}") scopes.pop();
    else if (token.endsWith(":")) {
      const name = JSON.parse(key);
      const names = scopes.at(-1);
      if (names.has(name)) throw new Error();
      names.add(name);
    }
  }
  return snapshot;
}

// A historical snapshot may come from a dirty checkout. Release checks must
// supply an independent full SHA, never infer the release from the snapshot.
export function verifySnapshot(raw, releaseSha) {
  return verifyGroups(raw, releaseSha, collectEvidence);
}

export function verifyAuthSnapshot(raw, expectedSha) {
  if (typeof expectedSha !== "string") throw new Error("Invalid Compose snapshot");
  return verifyGroups(raw, expectedSha, collectAuthEvidence);
}

function verifyGroups(raw, releaseSha, collect) {
  try {
    const snapshot = parseSnapshot(raw);
    const { runId, baseSha, dirty } = snapshot["auth-customer"];
    if (typeof runId !== "string" || typeof baseSha !== "string" ||
        !/^[0-9a-f]{40}$/.test(baseSha) || /^0+$/.test(baseSha) || typeof dirty !== "boolean" ||
        (releaseSha !== undefined && (dirty || baseSha !== releaseSha))) throw new Error();
    const validated = collect(runId, { baseSha, dirty },
      path => JSON.stringify(snapshot[basename(path, ".json")]));
    if (!isDeepStrictEqual(snapshot, validated)) throw new Error();
    const latest = Date.now() + clockSkewMs;
    for (const row of Object.values(validated)) {
      // collectEvidence already checks canonical timestamps and start <= finish.
      if (Date.parse(row.finishedAt) > latest) throw new Error();
    }
    return { baseSha, dirty, passed: Object.values(validated).reduce((n, row) => n + row.stats.passed, 0) };
  } catch {
    throw new Error("Invalid Compose snapshot");
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  const release = args[0] === "--release";
  const files = release ? args.slice(2) : args;
  try {
    if (!files.length) throw new Error();
    const summaries = files.map(path => verifySnapshot(readFileSync(path, "utf8"), release ? args[1] : undefined));
    console.log(release ? "Clean SHA matched" : "Historical evidence only", summaries);
  } catch {
    console.error("Missing or invalid Compose snapshot");
    process.exitCode = 1;
  }
}
