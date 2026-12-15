---
type: Added
---
- **RadialMenu** and **RadialMenuItem** (#679) place up to eight quick actions
  on a ring around a point. The ring is a WAI-ARIA menu: the arrow keys, Home
  and End move focus and wrap, Enter and Space run an item, Escape or Tab
  closes, and focus returns to the element that held it. The radius is pure CSS
  from `--target-min`, so it grows with `data-input` and matches `polarRadius`
  from `@vllnt/ui-core/spatial`. An item with `tone="danger"` needs two voice,
  gesture or agent `activate` intents within 5 seconds and says so in a status
  message; a tap or a key runs it at once. `@vllnt/ui-native` ships the same
  props.
