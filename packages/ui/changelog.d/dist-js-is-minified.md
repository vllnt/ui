---
type: Changed
---
- **The published JavaScript is minified, names kept** (#1002) - `dist` files
  lose their whitespace and ordinary comments but keep every name, directive
  and annotation: every function and class name, every `"use client"`
  directive as the first statement and every `/* @__PURE__ */` annotation
  stays, so bundlers still drop unused code. The install shrinks by
  about 500 KB unpacked and 60 KB packed. Your JavaScript bundle does not
  change. If Tailwind 3 scans `dist` for classes (the preset does), it builds
  the same rules plus about 50 unused ones (under 1 KB gzip). `ChronologicalTimeline`
  writes its right-side classes as `group-[[data-side=right]]`, the same CSS,
  which Tailwind 3 now always finds. `CHANGELOG.md`, `MIGRATION.md` and `docs/`
  still ship as readable text.
