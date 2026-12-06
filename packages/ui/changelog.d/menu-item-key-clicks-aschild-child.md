---
type: Fixed
---

- **Enter and Space on a `DropdownMenu`, `ContextMenu` or `Menubar` item run the `onClick` of an `asChild` child** (#1025) - the keys ran the item's `onSelect` but never clicked the item, so a `<button onClick>` given with `asChild` missed the keyboard. The keys now click the item, as Radix did: the child's `onClick` and the item's `onSelect` each run once, as on a pointer click.
  Also as on a pointer click: an item's own `onClick` now runs on Enter and Space, `onSelect` receives the click event (not the `keydown`, so read no `event.key` there), an `asChild` submit button submits its form, and a child `onClick` that calls `preventDefault()` cancels the keyboard select.
