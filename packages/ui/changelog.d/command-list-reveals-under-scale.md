---
type: Fixed
---
- **Command lists show the option End and Home move to** (#1021) - while a
  popover or dialog opens, its zoom scales the list, and the list scrolled
  short: End right after opening a long `Command`, `Combobox` or
  `MultiSelect` list left the last option hidden. The list now measures the
  option in its own pixels. In a `MultiSelect` without search, the
  highlighted option also keeps 4 px clear of the list's focus ring at the
  top and bottom. No API change.
