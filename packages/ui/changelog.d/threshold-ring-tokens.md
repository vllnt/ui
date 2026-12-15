---
type: Fixed
---
- **ThresholdRing arcs read at 3:1 on the page, and the notch shows on every
  arc** (#679). The arcs now use the `success`, `warning` and `destructive`
  theme tokens instead of fixed palette colors, which measured 2.1:1 (warning)
  and 2.5:1 (success) in the light theme. The empty track uses the `border`
  token (it was 1.1:1 as `secondary`): it is a decorative stroke, and every
  tone reads at 3:1 or more against it. The threshold notch is a solid
  `foreground` line over a `background` gap line, so it no longer disappears on
  the neutral arc. Arc, track and notch draw in system colors under
  forced-colors. A value that is not a finite number reads as `0` instead of
  `NaN`.
