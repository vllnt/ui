---
type: Added
---
- **DropdownMenu virtual focus** (#750) - `DropdownMenuContent` takes
  `focusModel="virtual"`, the `aria-activedescendant` model of the WAI-ARIA
  menu pattern. DOM focus stays on the `role="menu"` element; ArrowUp,
  ArrowDown, Home, End, typing and hover move the highlight, which carries
  `data-highlighted` and is named by the menu's `aria-activedescendant` (the
  item's stable `id`) and scrolls into view. Enter and Space run it, Escape
  closes the menu and returns focus to the trigger, Tab closes the menu and
  moves focus on from the trigger, and disabled items are skipped. No item takes focus, `asChild` links and buttons included:
  an item's `focus()` focuses the menu, and a press keeps focus on it. When
  the highlighted item is removed, `aria-activedescendant` is removed too.
  Checkbox and radio items work, and a submenu keeps focus while the keyboard
  or the pointer moves in it. A menu with no items leaves focus on the
  trigger, as in the roving model. The default stays `focusModel="roving"`,
  unchanged. In the virtual model, a keyboard press gives a checkbox or radio
  item's `onSelect` the highlighted item as `event.target`, not the first
  item.
