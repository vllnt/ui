# Flake ledger

Every test known to fail at random, why it fails, and what fixed it.

**Before you rerun a red job**, look for the failing test here:

- **Listed and fixed:** the fix did not hold. Reopen the entry (status `open`), add the run link, and find out why. Do not rerun just to get green.
- **Listed and open:** add the run link to the entry and its issue. A rerun is fine, but say in the PR that it was this flake.
- **Not listed:** prove that the failure is not caused by your change: it fails on `main` too, or a rerun of the same SHA passes. Then add an entry with the run link and open an issue.

No fix in this ledger may be a retry, a longer timeout or a `waitFor` around a check that should hold already. Fix the cause and show it with a reproduction that fails without the fix.

| Test | Cause | Fix | Status |
|------|-------|-----|--------|
| Storybook Vitest, `Overlay/AlertDialog` › Demo (`toBeVisible`) | The role query finds the dialog as soon as it is in the page, and the check ran right after. Its fade-in holds it at `opacity: 0` until the next frame, even with reduced motion (0.01 ms), and a busy runner can check before that frame. Same pattern in the Dialog, Sheet, Drawer, DropdownMenu and ContextMenu demos (ContextMenu had a `waitFor` around it). | `entered()` in `packages/ui/.storybook/demo.ts`: wait for ui-sdk's `data-starting-style` mark to clear and for the overlay's own animations before asserting it. Check: `Demo Runner/Checks` › EnteredWaitsForTheEnterAnimation. | fixed, #970 |
| CT `overlay-exit.visual.tsx` › drawer leaves with its veil within 600 ms (`> 60 ms` exit) | Escape reached the drawer before its open spring started (the spring runs on the parts inside the panel and on the veil, a few ms after the panel shows). A drawer that has not moved has nothing to animate back, so it left in 6–27 ms. A fast CI runner presses Escape that early; a loaded local host does not. | The `open` helper waits until the overlay has entered (ui-sdk's `data-starting-style` cleared, then a frame with no entering motion) before the test presses Escape. | fixed, #945, #970 |
| CT `overlay-exit.visual.tsx` › a dialog with reduced motion still leaves at once (`< 150 ms`) | A wall-clock bound on event-loop latency: the exit is 0.01 ms, but removal took 275 ms on a loaded host (7/180 locally in #945). | "At once" is asserted as the computed exit duration (< 1 ms); the removal bound is the 600 ms of the other modals. | fixed, #970 |
| E2E `brand-font.spec.ts` › the swap to JetBrains Mono shifts no layout (`< 0.001`) | The test delayed font files 800 ms with the glob `**/_next/static/media/*.woff2`, which misses the `?dpl=` URLs of the production build (#986), then summed every shift until 500 ms after `fonts.ready`. The fonts arrived undelayed, `fonts.ready` had already resolved (16/16 runs), and a later swap finished 1–8 ms before the window closed: in or out of it by chance. | Hold the font files (a pattern that allows the query) until the page shows the fallback face, release them, and count only the shifts from the release to the swap's layout. | fixed, #970 |
| E2E `native-catalog.spec.ts` › a user opens a native component from the route | The test clicked again inside a `toPass` loop that gave each click 5 s; a dev-server navigation took ~9 s, and the second click failed for good. | `followLink` (one click on a hydrated link), #917. 0 failures in 68 E2E jobs since. | fixed, #917 |
| E2E `native-catalog.spec.ts` › is its own self-canonical page (empty card list) | The Next dev server's Turbopack cache corrupted a JSON module (`SyntaxError: Unexpected end of JSON input` for `/fr/p/native/components`), so the page was an error page. Dev server only. | E2E runs on a `next start` production build since #986, which has no Turbopack dev cache. The test also checks the response status now, so an error page is named, not reported as an empty list. | fixed, #986, #970 |
