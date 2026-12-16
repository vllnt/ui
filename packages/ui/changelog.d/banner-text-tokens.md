---
type: Changed
---

- **`Banner` `success` and `warning` text follows the theme** - the text drew
  from the literal `emerald-900`/`amber-900` palette colours (`-200` in dark
  mode), so it ignored the active theme. It now takes the `foreground` token,
  like the `info` and `neutral` variants, and the bar tint, border and icon
  still carry the state. The text reads at 4.5:1 or more on its own tint in
  light and dark in every shipped theme, and a test now checks it.
