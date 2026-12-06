---
type: Fixed
---
- **`InteractiveTimeline` draws each axis tick once on short spans** (#991) -
  when the window held fewer days than the axis had room for ticks, the extra
  ticks all clamped to the end date, so the axis stacked the same label and
  React logged duplicate-key warnings. The axis now stops at the end date.
  Longer spans render the same ticks as before. No API change.
