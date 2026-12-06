---
type: Fixed
---
- **DropdownMenu virtual focus follow-ups** (#910) - In `focusModel="virtual"`,
  a press on a control in the menu that is not an item, such as a filter
  input, focuses that control again; only a press on an item keeps focus on
  the menu. A menu switched from `"virtual"` to `"roving"` while mounted gives
  its items back their own `focus()` and drops `aria-activedescendant`, so the
  arrow keys focus each item again.
