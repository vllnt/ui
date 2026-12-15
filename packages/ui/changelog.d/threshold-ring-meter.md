---
type: Fixed
---
- **ThresholdRing exposes its value to assistive technology** - the ring is now
  a `role="meter"` with `aria-valuenow`, `aria-valuemin`, `aria-valuemax` and
  `aria-valuetext` (a percentage by default; pass `aria-valuetext` to word it
  your way). It was a `role="img"` with a name and no value. Nothing changes
  visually.
