---
type: Changed
---
- **The published JavaScript is minified, names kept** (#1002) - `dist` files
  drop whitespace and simplify syntax, but keep every identifier, every
  `"use client"` directive as the first statement and every `/* @__PURE__ */`
  annotation, so bundlers still drop unused code. The install shrinks by about
  500 KB unpacked and 60 KB packed. Your bundle does not change, because your
  bundler minifies anyway. `CHANGELOG.md`, `MIGRATION.md` and `docs/` still
  ship as readable text.
