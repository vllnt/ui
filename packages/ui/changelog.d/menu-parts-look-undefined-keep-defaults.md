---
type: Fixed
---
- **A `createMenuParts` look key set to `undefined` keeps its default** (#1066) -
  `createMenuParts("Menu", { popup, item: undefined })` erased the default item
  classes, so the item lost its styles, and an `undefined` icon key lost its
  icon. Each look key now falls back to its default when it is `undefined` or
  `null`. The built-in menus are unchanged.
