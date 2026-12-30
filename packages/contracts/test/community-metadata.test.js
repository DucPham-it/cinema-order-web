import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { buildSpecs } from "../registry/build.mjs";
import { baselines, modules } from "../registry/modules.mjs";
import { communityModule } from "../schemas/community.metadata.js";

describe("Community OpenAPI schemas and metadata", () => {
  test("documents all 17 Community endpoints with valid examples matching Zod schemas", () => {
    expect(communityModule.service).toBe("core");
    expect(communityModule.routes).toHaveLength(17);

    const expectedOperations = [
      "POST /posts/upload-url",
      "GET /posts",
      "GET /posts/{postId}",
      "POST /posts",
      "PATCH /posts/{postId}",
      "DELETE /posts/{postId}",
      "PUT /posts/{postId}/reaction",
      "DELETE /posts/{postId}/reaction",
      "GET /posts/{postId}/comments",
      "POST /posts/{postId}/comments",
      "PATCH /comments/{commentId}",
      "DELETE /comments/{commentId}",
      "GET /admin/comments",
      "POST /admin/comments/bulk-delete",
      "POST /admin/comments/bulk-moderation",
      "PATCH /admin/posts/{postId}/moderation",
      "PATCH /admin/comments/{commentId}/moderation",
    ];

    const actualOperations = communityModule.routes.map(
      (route) => `${route.method.toUpperCase()} ${route.path}`,
    );
    expect(actualOperations).toEqual(expectedOperations);

    for (const route of communityModule.routes) {
      if (route.body && route.bodyExample !== undefined) {
        const parsed = route.body.safeParse(route.bodyExample);
        expect(parsed.success, `${route.method} ${route.path} bodyExample`).toBe(true);
      }
      for (const [status, response] of Object.entries(route.responses)) {
        if (response.schema && response.example !== undefined) {
          const parsed = response.schema.safeParse(response.example);
          expect(parsed.success, `${route.method} ${route.path} response ${status}`).toBe(true);
        }
      }
    }
  });

  test("published Core OpenAPI spec includes all Community operations and matches metadata", () => {
    const published = buildSpecs(baselines, modules);
    const committed = JSON.parse(
      readFileSync(new URL("../../../contracts/openapi.core.json", import.meta.url), "utf8"),
    );

    for (const route of communityModule.routes) {
      const liveOp = published.core.paths[route.path]?.[route.method];
      const committedOp = committed.paths[route.path]?.[route.method];
      expect(liveOp, `generated ${route.method} ${route.path}`).toBeDefined();
      expect(committedOp, `committed ${route.method} ${route.path}`).toBeDefined();
      expect(committedOp.operationId).toBe(route.operation.operationId);
      expect(committedOp.tags).toEqual(["community"]);
    }
  });
});
