---
type: Fixed
---
- **The Pages Router builds with the root entry and no `transpilePackages`** -
  `next build` of a Pages Router app that imports `@vllnt/ui` no longer fails
  with `ERR_MODULE_NOT_FOUND` for `next/link` or `ERR_UNKNOWN_FILE_EXTENSION`
  for a `.css` file (#820). The Pages Router loads the package through Node ESM,
  which needs `next/link.js` (`next` has no `exports` map) and cannot load a
  `.css` file. The built files now import `next/link.js`, `next/navigation.js`
  and `next/image.js`, and `FlowDiagram`'s `@xyflow/react` stylesheet comes from
  `@vllnt/ui/styles.css` instead of an import in the component. An app that does
  not import `styles.css` must import `@xyflow/react/dist/style.css` itself (see
  `MIGRATION.md`). A Vite or other non-Next build that aliases `next/*` to
  stubs must also match the `.js` form, as the README recipe now does.
  `check:dist-imports` now fails on a `next/*` import without `.js` and on any
  `.css` import left in `dist`.
