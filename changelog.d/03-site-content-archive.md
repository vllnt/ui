---
type: Added
---
- **Site content archive** (#915) - `pnpm site:content <dir>` writes everything
  the component site reads at build time (registry JSON, component metadata
  and story ids, docs MDX, web and native source, DESIGN.md, changelogs,
  themes, tokens, export names) with a `manifest.json` (schema version 1,
  package versions, commit, sha256 per file). The publish workflow attaches
  `ui-site-content-<version>.tar.gz` and its `.sha256` to each `v<version>`
  release and to a rolling `canary` prerelease. Contract:
  `docs/site-content.md`.
