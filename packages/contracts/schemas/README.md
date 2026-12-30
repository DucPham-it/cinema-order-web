# Shared Zod schemas

Request schemas, response schemas and route metadata are shared across services
and web. The [registry](../registry/modules.mjs) loads the exports used to
generate OpenAPI.

Run `npm run contracts:check` and `npx vitest run packages/contracts/test`
from the repository root. See [contract integration](../README.md).
