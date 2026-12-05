---
type: Added
---
- **`HIT_AREA_SELF`** (issue #849) - a transparent `::after` over a control's
  own box, for controls already at least `--target-min` in both directions.
  It covers rounded corners and, unlike `HIT_AREA`, is not transformed, so it
  snaps to whole pixels and never takes the edge of a control beside it.
  `TabsTrigger` and `SegmentedControlItem` carry it.
