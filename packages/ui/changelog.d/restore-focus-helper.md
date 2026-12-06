---
type: Added
---
- **`restoreFocus(element)`** (#1017) - gives focus back to `element` the way
  a closing popup does, so a `Tooltip` or `HoverCard` wrapped around it does
  not open. A plain `focus()` right after Enter counts as focus from the
  keyboard and opens them. Use it when your own popup or menu returns focus
  to its trigger. Focus that Tab brings back later still opens them.
