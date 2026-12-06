---
type: Fixed
---

- **Enter and Space on a `DropdownMenu`, `ContextMenu` or `Menubar` checkbox or radio item run the `onClick` of an `asChild` child** (#1046) - the keys toggled the checkbox or picked the radio but never clicked the item, so a `<button onClick>` given with `asChild` missed the keyboard. The keys now click the item, as Radix did and as #1025 did for plain items: the child's `onClick` and the value change (`onCheckedChange` or `onValueChange`) each run once, and the menu closes or stays open as on a pointer click.
  Also as on a pointer click: an item's own `onClick` now runs on Enter and Space, a child `onClick` that calls `preventDefault()` cancels the keyboard pick (the value stays and the menu stays open), and the `details.event` of `onCheckedChange` and `onValueChange` is the click, not the `keydown` (its `details.source` is still `"keyboard"`), except on the radio item that already holds the value.
  Known gap: with `closeOnSelect={false}`, Enter or Space on the radio item that already holds the value still doesn't click it, because ui-sdk reports nothing in that case.
