---
type: Fixed
---
- **MultiSelect without search reaches options that share a label, and jumps by typed letters** (#1030) - with
  `searchable={false}`, the arrow keys, Home and End now reach every option
  even when two options have the same label; before, the second one could not
  be highlighted. Typing a letter moves the highlight to the next option whose
  label starts with it, and letters typed within 500 ms build one prefix.
  Space still toggles the highlighted option, unless it continues a typed
  prefix that still matches.
