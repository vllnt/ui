---
type: Added
---

- `@vllnt/ui-core/package.json` resolves, so a tool or an agent can read the
  installed version. Before, Node refused it with `ERR_PACKAGE_PATH_NOT_EXPORTED`
  because the `exports` map did not list it.
- `@vllnt/ui-core/tokens.schema.json` and `@vllnt/ui-core/contracts.schema.json`
  serve the two JSON Schemas the package already ships, next to `tokens.json`
  and `contracts.json`.
