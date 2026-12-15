---
type: Changed
---

- **Glass muted text and input borders are one step stronger** (#622) - web and
  native share these two tokens, and the native regular tint needed more
  contrast. Light `glass-muted-foreground` goes from `#404040` to `#393939` and
  `glass-input` from `#595959` to `#535353`; dark `glass-muted-foreground` goes
  from `#d4d4d4` to `#dddddd` and `glass-input` from `#a3a3a3` to `#b6b6b6`.
  Muted text and input borders still belong on the dense tint on the web.
