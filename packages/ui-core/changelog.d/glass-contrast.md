---
type: Fixed
---

- `glass.mutedForeground` and `glass.input` hold 4.5:1 and 3:1 on the regular
  and the dense tint over a white, a grey and a black backdrop. The regular
  tint failed: 4.11:1 and 2.78:1 on light over black, 4.18:1 and 2.46:1 on
  dark over white. Light is now `#393939` and `#535353`, dark `#dddddd` and
  `#b6b6b6` (`color.glass-muted-foreground`, `color.glass-input`; #622).
