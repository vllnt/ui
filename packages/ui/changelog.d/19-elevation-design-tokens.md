---
type: Deprecated
---
- **`elevation.*` design tokens** (issue #846) - the consumer-facing change is
  in `@vllnt/ui-core` (`designTokens.elevation`, `tokens.json`); `@vllnt/ui`
  itself has no `elevation` CSS variable or class. `elevation.none`, `sm`, `md`
  and `lg` keep their string values; the new `deprecated` map in `tokens.json`
  carries a "Deprecated:" note for each. To migrate, read `shadow.raised`
  (`--shadow-raised`) in place of `elevation.sm`, and `shadow.overlay`
  (`--shadow-overlay`) in place of `elevation.md` and `elevation.lg`, as the
  Tailwind preset already does. `shadow.*` is empty in the flat default; an app
  that wants the old look copies the old `elevation` value into its own theme.
  The tokens stay for every 0.x release and leave no earlier than the next
  major, listed under Breaking.
