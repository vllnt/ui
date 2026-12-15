---
type: Added
---

- `@vllnt/ui-core/list` holds two pure helpers that `@vllnt/ui` and
  `@vllnt/ui-native` each carry their own copy of today. `keyByOccurrence` keys
  items that have no id and may repeat. `rovingTarget` picks the index a key
  press moves focus to in a roving-focus group: arrows of the `next` and
  `previous` intents, Home and End, and PageUp and PageDown with `pageStep`.
  Nothing imports the subpath yet, so no bundle grows.
