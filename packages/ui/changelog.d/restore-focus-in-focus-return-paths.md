---
type: Fixed
---

- **Closing a CompletionDialog, the mobile Sidebar, a dialog using `useReturnFocus`, or a Dialog, Sheet, Drawer or AlertDialog with an `onCloseAutoFocus` handler no longer opens a tooltip around the opener** (#1023) - these gave focus back with a plain `focus()`, which right after Escape counts as focus from the keyboard, so a `Tooltip` or `HoverCard` around the opener opened. They now return focus with `restoreFocus`. Focus from Tab still opens them, and an opener the page scrolled out of view while the popup was open still scrolls back into view.
