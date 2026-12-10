import { readFileSync } from "node:fs";

const core = JSON.parse(readFileSync(new URL("../../contracts/openapi.core.json", import.meta.url), "utf8"));

export function example(path, method, status) {
  const body = core.paths[path]?.[method]?.responses[status]?.content?.["application/json"]?.example;
  if (!body) throw new Error(`Missing contract example: ${method} ${path} ${status}`);
  return structuredClone(body);
}

// Request interception is explicitly mock evidence, never an API integration test.
export async function respond(page, url, path, method, status, edit = body => body) {
  const response = JSON.stringify(edit(example(path, method, status)));
  await page.route(url, route => route.fulfill({ status, contentType: "application/json", body: response }));
}
