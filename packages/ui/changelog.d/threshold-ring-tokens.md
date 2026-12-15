---
type: Fixed
---
- **ThresholdRing arcs and track read at 3:1 on the page** (#679). The arcs
  now use the `success`, `warning` and `destructive` theme tokens instead of
  fixed palette colours, which measured 2.1:1 (warning) and 2.5:1 (success) in
  the light theme. The empty track uses the `input` token (it was 1.1:1), and
  both draw in system colours under forced-colors. A value that is not a finite
  number reads as `0` instead of `NaN`.
