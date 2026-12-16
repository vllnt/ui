---
type: Fixed
---

- `validateComponentContracts` words a blank name, description, role or
  `inherits` as `<path> is "  "; use text that is not blank.` It said `non-empty
  text`, but the check also rejects text that is only spaces. A blank enum value
  now reads `<path>.values[0] is "  "; use a number or text that is not blank.`
  It said `strings or numbers`. The same inputs are rejected as before, and the
  JSON Schema agrees.
