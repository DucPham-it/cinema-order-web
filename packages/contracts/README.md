# OpenAPI integration (N5)

`npm run contracts:generate`, `npm run contracts:lint`, `npm run contracts:check`.
Generator writes three OpenAPI 3.1 JSON files; check exits 1 on drift. CI also regenerates and checks `git diff --exit-code -- contracts/`.

The files under `baseline/` preserve shared documentation, examples and compatibility checks for the registered modules. Do not edit generated files by hand. N1–N4 migrate their operations into modules under `schemas/`, then N5 adds the exports to `registry/modules.mjs`. A registered operation replaces the same method/path in the baseline. Duplicate module registrations fail.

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

The registry loads Auth (10 operations), Users (7) and Notification (1) from N1, Operations/Reporting (3) and Catalog (49) from N2, Booking/Tickets (13) and Community (12) from N3 and Payment (3) plus the Core webhook (1) from N4. For a matching method and path, the generator fills missing operation IDs, descriptions, permission and service-auth metadata, and security requirements from the baseline. An explicit empty security list stays public. Parameter examples match by location and name, ignoring case only for headers. Matching headers retain the public spelling from the baseline. Booking responses share the generated Ticket component when their item schemas match exactly. The Operations ticket DTO remains separate. The generator preserves missing response headers and error-code lists only for retained statuses. It never restores removed parameters or overrides the owner's Zod validation.

For Catalog, the registry preserves the published client constraints that Zod does not emit in input mode. Request bodies disallow extra keys in OpenAPI even though Zod strips them at runtime. The shared movie field requires unique genre IDs in requests and responses. PostgreSQL enforces this through `movie_genres_pkey`, and Core maps duplicates to HTTP 409. The [contract tests](../../test/contracts.test.js) compare all 49 operations with the pre-migration baseline independently of the Catalog preview.

The default registry calls N2’s [catalogModule](schemas/catalog.metadata.js) with the Core baseline for Catalog, showtime management and Admin. All 99 operations are registered (95 Core, 3 Payment, 1 Notification). The inventory checks for fallback even when a removed registration would still leave a valid path in the generated JSON.

Run `npm run contracts:generate -- --catalog-preview` to compare N2’s export with the registered module. Preview writes only to `packages/contracts/dist/catalog-preview`. Run `npm run contracts:check -- --catalog-preview` to check those files separately.

### Payment and webhook handoff

The registry calls N4’s [paymentModules](schemas/payment.metadata.js) with the Core and Payment baselines. Payment exposes creation (201), simulation (202) and refund (202). Core accepts payment and refund events (200). The generator preserves service authentication, the webhook signature and timestamp requirements, and error responses.

The registry passes both simulation outcomes and all four webhook scenarios as named request examples. The generated media object uses only `examples` for these operations. Run `node --test test/contracts.test.js test/mock-examples.test.js` to check routing, authentication metadata, schema changes, invalid examples and drift. These checks validate documentation and mocks. Payment delivery and transaction tests belong to the service owners.

### Operations fixtures

The registry uses N2’s Operations schemas and permissions. The published check-in example links its formatted input to the ticket in the Booking lookup fixture. Sales query examples reuse the cinema and movie from the showtime fixture. Run `npm run test:mock` to check the links, error examples and CORS preflight. Mock responses do not exercise real ticket validation.

### Booking handoff

The [registry](registry/modules.mjs) loads the same baseline documents used by the generator. It passes N3’s [bookingTicketRoutes](schemas/booking-tickets.js) and the Core baseline to [bookingModule](registry/booking.mjs). This covers the booking lifecycle and ticket DTOs embedded in booking responses. Ticket check-in is a separate operation owned by N2.

The adapter maps Zod request objects to path, query and header parameters, wraps success DTOs in the public response envelope and keeps baseline examples, security alternatives and error responses. It requires an existing method, path and success status. The generator removes obsolete W1 Booking components after inlining DTOs and keeps definitions referenced transitively by other consumers.

Run `node --test test/booking-adapter.test.js test/contracts.test.js` after generation. These tests check registration, guest headers, request and response examples, indirect references and detection of spec drift. Run `npm run contracts:lint`, `npm run contracts:check` and `npm run test:mock` before publishing the specs.

## Operation inventory

Run `node packages/contracts/registry/inventory.mjs` from the repository root. The [reviewed snapshot](../../docs/evidence/w2-n5-registry.json) lists each service, method and path, grouped by baseline tag or first URL segment. Metadata coverage counts registered operations, not implemented endpoints. The summary is separate from test coverage.

After an owner delivers route metadata, run `node packages/contracts/registry/inventory.mjs --write` and inspect the diff alongside the generated specs. The check detects lost metadata, removed operations, unknown or duplicate registrations, security requirement changes and lost JSON examples. Explicit contract changes require owner review. Keep the old snapshot until the change has been assessed. Run `node --test test/n5-readiness.test.js` and `npm run contracts:check` before submitting.

### Google OAuth handoff

The Auth module includes two Google Sign-In operations:

- POST /auth/google/challenge
- POST /auth/google

Both operations are generated from N1's Auth route metadata
and Zod schemas.

The Core baseline and reviewed operation inventory include
these operations to preserve contract coverage, security
requirements and regression checks.