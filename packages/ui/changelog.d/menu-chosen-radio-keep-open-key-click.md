---
type: Fixed
---

- **Enter and Space on the `DropdownMenu`, `ContextMenu` or `Menubar` radio item that already holds the value click it when `closeOnSelect={false}`** (#1059) - before, the keys did nothing there, so the `onClick` of an `asChild` child never ran, while a pointer click ran it. Now the keys click the item as a pointer does: the child's `onClick` runs once, the value stays, no `onSelect` or `onValueChange` runs, and the menu stays open.
  Known gap: inside a submenu, Enter or Space on that item still doesn't click it, because ui-sdk would close the submenu first.
