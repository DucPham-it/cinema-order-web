# OpenAPI integration (N5)

`npm run contracts:generate`, `npm run contracts:lint`, `npm run contracts:check`.
Generator writes three OpenAPI 3.1 JSON files; check exits 1 on drift. CI also regenerates and checks `git diff --exit-code -- contracts/`.

The files under `baseline/` preserve the W1 contracts while module owners prepare Zod/metadata. They are a migration bridge, **not evidence that all specs derive from business schemas**. Do not edit generated files by hand. N1–N4 migrate their operations into modules under `schemas/`, then N5 adds the exports to `registry/modules.mjs`. A registered operation replaces the same method/path in the baseline. Duplicate module registrations fail.

Module interface (illustrative only, no business endpoint):

```js
export const exampleModule = {
  service: "core",
  routes: [{
    method: "get", path: "/example/{id}",
    operation: { operationId: "example", summary: "Example", security: [] },
    parameters: { path: { id: z.uuid() }, query: { q: z.string().optional() } },
    responses: { 200: { description: "OK", schema: z.object({ id: z.uuid() }) } },
  }],
};
```

Each service has its own @asteasolutions/zod-to-openapi registry. OpenApiGeneratorV31 builds the registered paths. Zod 4 converts individual parameters and bodies in input mode and responses in output mode to preserve defaults and required fields. Untouched methods on the same path stay in the baseline.

Schemas must be representable by Zod 4 JSON Schema conversion (input and output modes); unsupported transforms fail rather than silently weakening a contract. Supply descriptions/examples/security/headers from the module contract. Include validation tests in the owner's module. N5 does not supply business schemas for N1–N4.

The registry loads Auth (8 operations), Users (7) and Notification (1) from N1. For a matching method and path, the generator fills missing operation IDs, descriptions, permission and service-auth metadata, and security requirements from the baseline. An explicit empty security list stays public. Parameter examples match by location and name, ignoring case only for headers. The generator preserves missing response headers and error-code lists only for retained statuses. It never restores removed parameters or overrides the owner's Zod validation.

Catalog/Operations (N2), Booking/Tickets (N3) and Payment/Webhooks (N4) still use the baseline in the published specs. Test each handoff with the owner modules enabled before closing AC05.

### Booking handoff

After the N3 schema module lands, use `bookingModule(bookingTicketRoutes, baselines.core)` from `registry/booking.mjs` when constructing the registry. The second argument is the Core OpenAPI document. The adapter maps Zod request objects to path, query and header parameters, wraps success DTOs in the public response envelope and keeps baseline examples, security alternatives and error responses. It requires an existing method, path and success status. Review security schemes again when the owner changes guest headers.

The adapter is tested separately until registration. Run `npm run contracts:generate`, `npm run contracts:lint`, `npm run contracts:check` and `npm run test:mock` after registering a module. Verify that the generated request and response examples still match the exported schemas.
