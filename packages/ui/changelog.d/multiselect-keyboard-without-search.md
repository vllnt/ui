---
type: Fixed
---
- **MultiSelect without search works from the keyboard** (#1008) - with
  `searchable={false}`, the open list now takes focus. Arrow Up and Arrow Down
  move the highlight, Home and End jump to the first and last option, Enter
  and Space toggle the highlighted option, and Escape closes the list. Screen
  readers hear the highlighted option through `aria-activedescendant`.
