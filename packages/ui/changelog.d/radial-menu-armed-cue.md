---
type: Changed
---

- **A RadialMenu danger item that waits for its second `activate` has a cue
  beyond colour** (#679). Its description says to activate again: a hidden hint
  joins the item's `aria-describedby` while it waits, and your own
  `aria-describedby` stays. In forced colours the item also shows a dashed
  `Highlight` outline with a gap, beside the `Highlight` fill.
