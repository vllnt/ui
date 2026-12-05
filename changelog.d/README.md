# Changelog fragments (root)

Fragments for the root `CHANGELOG.md`, which feeds the site, the feeds and the GitHub Release notes. Same format and commands as [`packages/ui/changelog.d/README.md`](../packages/ui/changelog.d/README.md); entries here render with no blank line between them.

`02-component-count.md` holds the `Total component count` line. A PR that adds or removes a component updates it (`apps/registry/lib/component-count.test.ts` checks it). `pnpm changelog:assemble` folds it into the release section and deletes it like any other fragment, so the first component PR after a release adds a new count fragment (for example `00-component-count.md`, type `Added`, so it sorts first as before; `- Total component count: **N** (up from M).`).
