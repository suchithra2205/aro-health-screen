---
name: OpenAPI generated naming collisions
description: Avoid collisions between Orval-generated Zod operation schemas and component type exports.
---

When adding request/response schemas to this workspace's OpenAPI spec, use entity-shaped component names and avoid names that Orval derives from operation IDs, such as `ScreeningTurnResponse`.

**Why:** Orval emits both operation-level Zod schemas and reachable component types through the shared barrel, so an apparently valid component name can produce a TS2308 duplicate export during codegen.

**How to apply:** After each spec change, run codegen and the library typecheck before wiring routes or frontend hooks.