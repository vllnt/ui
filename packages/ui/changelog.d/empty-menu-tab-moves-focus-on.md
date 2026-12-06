---
type: Fixed
---

- **Tab from an empty menu moves focus on** (#1034) - a `DropdownMenu`,
  `ContextMenu` or `Menubar` menu with no items, opened from the keyboard,
  left focus on its trigger, so Tab and Shift+Tab closed it and dropped focus
  on the page body. They now close it and move focus to the control after or
  before the trigger, as with a menu that has items.
