# Empirical Anti-Regression & Mutation-Proof Verification System

`@vllnt/ui` ships a four-layer empirical anti-regression system that proves two things on every release and pull request:

1. **All consumer, API, CSS-token, accessibility, and live-demo invariants pass** against the real built and packed `@vllnt/ui` tarball.
2. **Every gate is empirically live** — each layer injects real planted regressions (12 total across all layers) and fails closed unless **100% (12/12)** of those mutations are caught.

---

## Architecture

| Layer | Entrypoint | What it verifies | Planted mutations | Wired into CI |
|-------|------------|------------------|-------------------|---------------|
| **Layer 1 — API, Subpath, CSS & Peer Contract Lock** | `packages/ui/scripts/check-api-regression.mjs` + `packages/ui/scripts/anti-regression-baseline.json` + `packages/ui/src/lib/anti-regression.test.ts` | Locks all 1,635 `0.4.0` stable root exports (`apps/registry/scripts/ui-exports/0.4.0.txt`) directly against `dist/index.d.ts`, enforces strict runtime (`dist/index.js`) ↔ value declaration (`dist/index.d.ts`) parity, 9 required static exports, all 335 `@vllnt/ui/<name>` subpaths, all 195 `--*` CSS custom properties in `styles.css` (covering every `packages/design/tokens.json` CSS variable), Next.js isolation outside `./adapters/next`, zero forbidden deps (`@radix-ui/`, `cmdk`, `vaul`), and peer dependency optionality (`next` optional). | **6 mutations**: dropped runtime export (`Button` from `dist/index.js` only), dropped declaration exports (`Button` & `ButtonProps` from `dist/index.d.ts` only), dropped `./adapters/next` export, stripped `--primary` CSS variable, leaked `next/link.js` import in non-adapter dist, reintroduced `@radix-ui/react-dialog` + non-optional `next` peer. | `pnpm test:once` (unit test) + `pnpm -F @vllnt/ui pack:check` |
| **Layer 2 — Real-Browser Next.js 16 Consumer + WCAG 2.2 AA** | `packages/ui/scripts/check-next-consumer.mjs` + `packages/ui/test/fixtures/next-consumer/` | Installs the packed tarball into an isolated Next.js 16 App Router app outside the workspace, asserts realpath isolation, runs `tsc --noEmit` + `next build` + `next start`, audits 4 viewport × theme combinations (`1280×800` & `375×812` × light & dark) with `axe-core` (`wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22aa`), verifies 8 interactive flows (`Button`, `Tabs`, `Dialog` + Escape, `Toaster`/`toast()`, external `Link` sr-only label, `FlowDiagram` CSS, `data-glass="on"`, `Breadcrumb` SPA nav via `NextAdapter`), and (`--with-upgrade`) verifies a live `0.4.0 → packed` upgrade per `MIGRATION.md`. | **2 mutations**: injected unlabeled `<button>` + low-contrast text caught by `runAxeAudit(page)`, stripped `.react-flow__pane` stylesheet rules caught by `assertFlowDiagramStyled(page)`. | `pnpm -F @vllnt/ui pack:check` (without upgrade); `pnpm verify:anti-regression --mode=full` (with `0.4.0` upgrade) |
| **Layer 3 — Cross-Origin Live Demo Probe** | `packages/ui/scripts/check-demo-regression.mjs` | Serves built Storybook on `127.0.0.1` inside a cross-origin `localhost` host page with a focused parent `<input>`, verifying all 8 demo invariants across `1100×450`, `750×450`, and `375×450` × animated (`globals=demo:true`) & `prefers-reduced-motion: reduce`. | **4 hostile-demo mutations** served from the same cross-origin server: `hostile-focus-steal`, `hostile-storage-leak`, `hostile-scroll-jump`, `hostile-overflow`. | `pnpm verify:anti-regression --mode=full` |
| **Layer 4 — Unified Orchestrator & Fail-Closed Ledger** | `scripts/verify-anti-regression.mjs` + `scripts/verify-anti-regression.test.mjs` | Orchestrates Layers 1–3 against a single freshly packed tarball, emits a structured JSON ledger (`--report <path>`), and fails closed if any required pillar fails or if `caughtMutations < totalMutations` (requires 100% catch rate). | Unit-tested in `node --test scripts/verify-anti-regression.test.mjs`. | `node --test scripts/verify-anti-regression.test.mjs` (`pnpm preflight`) |

---

## Running Verification

Build `@vllnt/ui` first:

```bash
pnpm -F @vllnt/ui build
```

### Quick / CI-equivalent run (Layers 1–2, 8 planted mutations)

```bash
pnpm verify:anti-regression --mode=ci
```

### Full release verification (Layers 1–3 + `0.4.0 → packed` upgrade, 12 planted mutations)

```bash
pnpm verify:anti-regression --mode=full --report ~/.cache/ui/anti-regression-build/report.json
```

If `packages/ui/storybook-static` is absent, `--mode=full` automatically builds Storybook into a temporary cache directory under `~/.cache/ui/anti-regression-sb` and deletes it after verification. To reuse an existing build, pass `--storybook-dir <path>`.

### Individual Layer Commands

```bash
# Layer 1: API, subpath, CSS-token & peer contract + 6 mutations
pnpm -F @vllnt/ui check:api-regression

# Layer 1 unit tests (runs without dist/)
pnpm -F @vllnt/ui exec vitest run src/lib/anti-regression.test.ts

# Layer 2: Next.js 16 consumer + WCAG 2.2 AA + 2 mutations (add --with-upgrade for 0.4.0 migration)
pnpm -F @vllnt/ui check:next-consumer

# Layer 3: Cross-origin live demo probe + 4 hostile-demo mutations (--sample | --all | --demos=id1,id2)
pnpm -F @vllnt/ui check:demo-regression --sample

# Full packed-package CI entrypoint (publint, attw, Layer 1, Vite consumer, Layer 2, Node resolution, subpath types)
pnpm -F @vllnt/ui pack:check

# Layer 4 fail-closed ledger unit tests
node --test scripts/verify-anti-regression.test.mjs
```

---

## Planted-Regression Mutation Catalog (12 Total)

Every gate proves it is live by catching its own planted regressions:

| # | Layer | Mutation ID | Planted Regression | Expected Gate Response |
|---|-------|-------------|--------------------|------------------------|
| 1 | L1 | `api-drop-runtime-export` | Drops `Button` from `dist/index.js` runtime exports only (`dist/index.d.ts` kept intact) | Fails `runtime-declaration-parity` |
| 2 | L1 | `api-drop-declaration-export` | Drops `Button` and `ButtonProps` from `dist/index.d.ts` declaration exports only (`dist/index.js` kept intact) | Fails `stable-exports` + `runtime-declaration-parity` |
| 3 | L1 | `api-drop-static-export` | Deletes `./adapters/next` from `package.json` exports | Fails `static-exports` |
| 4 | L1 | `api-strip-css-custom-property` | Removes `--primary` from `styles.css` | Fails `css-custom-properties` |
| 5 | L1 | `api-leak-next-import` | Injects `import "next/link.js"` into a non-adapter dist module | Fails `no-next-leak` |
| 6 | L1 | `api-forbidden-dep-and-non-optional-next` | Adds `@radix-ui/react-dialog` to `dependencies` and sets `next` peer `optional: false` | Fails `forbidden-dependencies` + `required-peers` |
| 7 | L2 | `next-a11y-unlabeled-and-low-contrast` | Injects an unlabeled `<button>` and low-contrast `<p>` into the live Next.js page | `runAxeAudit(page)` reports `button-name` + `color-contrast` violations |
| 8 | L2 | `next-flow-diagram-css-stripped` | Strips `.react-flow__pane` / `.react-flow__container` stylesheet rules on the live page | `assertFlowDiagramStyled(page)` throws (verifying `@vllnt/ui/flow-diagram.css` `z-index: 1` & `touch-action: none` are active) |
| 9 | L3 | `hostile-focus-steal` | Synthetic cross-origin demo calls `el.focus()` during playback | Probe catches `host-focus-preserved` (parent blur) |
| 10 | L3 | `hostile-storage-leak` | Synthetic cross-origin demo writes `localStorage.setItem("anti-regression-leak", "1")` | Probe catches `storage-and-dom-isolation` |
| 11 | L3 | `hostile-scroll-jump` | Synthetic cross-origin demo calls `window.scrollTo(0, 120)` | Probe catches `iframe-scroll-zero` |
| 12 | L3 | `hostile-overflow` | Synthetic cross-origin demo renders a visible control at `top: 470px` | Probe catches `viewport-height-fit` (`maxBottom > 450px`) |

---

## Updating `anti-regression-baseline.json` for Intentional Changes

- **Adding a new component subpath or CSS custom property:** Append the new subpath to `requiredSubpaths` or the new `--*` token to `requiredCssCustomProperties` in `packages/ui/scripts/anti-regression-baseline.json` (keep both arrays sorted). `packages/ui/src/lib/anti-regression.test.ts` enforces alignment between `anti-regression-baseline.json`, `styles.css`, `packages/design/tokens.json`, `package.json`, and `src/components/index.ts`.
- **Planned major/breaking export removal:** Never silently remove a name from `apps/registry/scripts/ui-exports/0.4.0.txt`. Instead, list the intentionally removed export name(s) in `intentionalBreakingRemovals` inside `packages/ui/scripts/anti-regression-baseline.json`, document the migration path in `packages/ui/MIGRATION.md`, and explain the breaking change in the PR body.
- **Advancing the stable baseline version:** After publishing a new stable release (for example `0.5.0`), snapshot its exports via `pnpm -F @vllnt/ui-registry registry:snapshot-exports <unpacked-tarball> <version>`, update `stableVersion` and `exportsSnapshotPath` in `packages/ui/scripts/anti-regression-baseline.json`, and clear `intentionalBreakingRemovals`.
