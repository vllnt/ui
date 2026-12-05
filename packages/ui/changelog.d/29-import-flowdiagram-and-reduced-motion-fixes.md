---
type: Fixed
---
- **`optimizePackageImports` prunes a root import under webpack** (#882) - in
  a Next 16 webpack build with `experimental.optimizePackageImports:
  ["@vllnt/ui"]`, a page that renders one client component imported from
  `@vllnt/ui` loaded 680.6 KB gzipped of client JS against 182.4 KB for the
  same component from its subpath (`Switch`: 680.6 KB against 189.2 KB). It
  now loads the same as the subpath import (182.4 KB and 189.2 KB). The root
  `dist/index.js` re-exported the components through a second barrel
  (`export * from "./components/index.js"`), and Next's barrel optimizer
  resolves a name behind a nested `export *` to that barrel, not to its
  module. The root now re-exports each component from its own module, in the
  barrel's order; the exported names and the bundle of every export are
  unchanged. Turbopack, the Next 16 default, already
  loaded the same for both imports. Plain webpack with no
  `optimizePackageImports` still loads every client module the root reaches
  (Next makes them all client entries of the page), so import by subpath
  there, as the README says. A new `pnpm -F @vllnt/ui check:client-js`, which
  `size` now runs after the bundle size budgets, builds a small Next app with
  webpack and with Turbopack and fails when a root import of one client
  component loads more than 5 KB gzipped over its subpath import (main's root
  fails it with a 485.9 KB gap). `next` 16.4.6 is now a devDependency, since
  the check needs Next 16.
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
- **FlowDiagram fills the fullscreen dialog** - the canvas was 0 px high in
  fullscreen, so the dialog showed only its header and the close button. It now
  fills the dialog body under the title, at any window size. The diagram in the
  page keeps its size (#838).
- **FlowDiagram zoom buttons step from the real zoom** - Zoom in and Zoom out
  stepped from a private copy of the zoom, so the first press after load landed
  on 1.2 (zooming out from a fit at 2.0) and Fit view or a wheel zoom were
  ignored. They now move 0.2 from the zoom the canvas has and stop at its
  limits. The `zoom` that `useFlowDiagram()` returns follows the canvas too
  (#839).
- **Globe3D holds still under reduced motion** - with `prefers-reduced-motion:
  reduce`, `Globe3D` no longer auto-rotates, even with `autoRotate` on (the
  default). Dragging still rotates it (#848).
- **AnimatedTestimonials autoplay holds under reduced motion** - with
  `autoplay` on and `prefers-reduced-motion: reduce`, it stays on the current
  entry; Previous and Next still work (#848).
- **UnicodeSpinner slows under reduced motion** - each frame lasts 1.5 times
  as long under `prefers-reduced-motion: reduce`, as `Spinner` turns slower.
  It keeps moving because the motion is the loading feedback (#848).
- **Static surfaces no longer respond to hover** - `CreditBadge`, `PlanBadge`,
  the `SubscriptionCard` badge, `BentoCard`, `Watchlist` rows and
  `MarketTreemap` tiles drop their hover fill, shadow or lift: none of them is
  an action (#848).
