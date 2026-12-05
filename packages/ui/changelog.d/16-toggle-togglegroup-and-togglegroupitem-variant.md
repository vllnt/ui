---
type: Added
---
- **`Toggle`, `ToggleGroup` and `ToggleGroupItem` `variant="unstyled"`** (#749) -
  keeps the pressed state, roles, `aria-pressed` / `aria-checked`, `data-state`,
  keyboard and `asChild`, and adds no classes of its own: each part's class list
  is only its `className`, and `size` has no effect. On `ToggleGroup` it also
  drops the group's layout classes and applies to every item.
  `toggleVariants({ variant: "unstyled" })` returns only the caller's classes;
  the other variants render the same class strings as before.
