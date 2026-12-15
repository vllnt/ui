---
type: Changed
---

- `polarAngles` and `polarRadius` throw a `RangeError` that names the field, the
  value it received and what to use, for example `polarAngles input.sweep is 0;
  use a number from -360 to 360 other than 0.` The old text was `Ring input out
  of range.` for every input. The error is still a `RangeError`. One input
  changes: a negative `polarRadius` `targetMin` now throws even when a positive
  `gap` made `targetMin + gap` 0 or more, so the message names `targetMin`
  instead of a sum with a gap the caller never passed. A `gap` that makes the
  sum negative or not finite still throws, naming the sum.
- `validateSceneSpec` words each problem as one sentence with the path, the value
  received and what to use, for example `nodes[0].kind is "window"; use one of
  hud, label, panel.` An unknown key lists the keys that exist. The list still
  has one entry per problem, and an empty list still means a valid scene.
