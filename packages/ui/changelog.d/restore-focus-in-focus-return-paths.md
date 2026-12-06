---
type: Fixed
---

- **Closing a CompletionDialog, the mobile Sidebar or a dialog using `useReturnFocus` no longer opens a tooltip around the opener** (#1023) - these gave focus back with a plain `focus()`, which right after Escape counts as focus from the keyboard, so a `Tooltip` or `HoverCard` around the opener opened. `useReturnFocus`, `useFocusContainment`, CompletionDialog and the mobile Sidebar now return focus with `restoreFocus`. Focus from Tab still opens them.
