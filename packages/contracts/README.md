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

Schemas must be representable by Zod 4 JSON Schema conversion (input and output modes); unsupported transforms fail rather than silently weakening a contract. Supply descriptions/examples/security/headers from the module contract. Include validation tests in the owner's module. N5 does not supply business schemas for N1–N4.

Pending: Auth/Users/Notification (N1), Catalog/Operations (N2), Booking/Tickets (N3), Payment/Webhooks (N4), including raw check-in vs canonical ticket rules. AC05 stays partial until these handoffs and lint/drift evidence are complete.
