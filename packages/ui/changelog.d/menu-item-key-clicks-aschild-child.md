---
type: Fixed
---

- **Enter and Space on a `DropdownMenu`, `ContextMenu` or `Menubar` item run the `onClick` of an `asChild` child** (#1025) - the keys ran the item's `onSelect` but never clicked the item, so a `<button onClick>` given with `asChild` missed the keyboard. The keys now click the item, as Radix did: the child's `onClick` and the item's `onSelect` each run once, as on a pointer click.
