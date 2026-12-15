---
type: Added
---

- `@vllnt/ui-core/ring` holds the ring layout (`polarAngles`, `polarRadius` and
  `MAX_ITEMS_PER_RING`) and `@vllnt/ui-core/intent-target` holds
  `normalizeIntentTarget`. Each loads without the voice matcher or the intent
  provider, so a bundler that does not tree-shake (Metro) loads less. The
  functions are the same ones: `@vllnt/ui-core/spatial` still exports all four
  names, so existing imports keep working.
