---
type: Added
---

- `@vllnt/ui-core/list` holds two pure helpers that `@vllnt/ui` and
  `@vllnt/ui-native` each carry their own copy of today. `keyByOccurrence` keys
  items that have no id and may repeat. `rovingTarget` picks the index a key
  press moves focus to in a roving-focus group: arrows of the `next` and
  `previous` intents, Home and End, and PageUp and PageDown with `pageStep`.
  It returns the focused index when a key applies but focus stays, so a
  renderer still calls `preventDefault` at an edge, and `undefined` only when
  the key does not apply. Home and End go to the first and last enabled item,
  also from a disabled focused item. A `pageStep` that is not a positive
  integer throws a `RangeError` that names the value received. Nothing imports
  the subpath yet, so no bundle grows.
