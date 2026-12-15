---
type: Fixed
---

- `validateComponentContracts` words a blank name, description, role or
  `inherits` as `<path> must be text that is not blank.` It said `non-empty
  text`, but the check also rejects text that is only spaces. A blank enum value
  now reads `<path>.values must hold numbers or text that is not blank.` It said
  `strings or numbers`. The same inputs are rejected as before, and the JSON
  Schema agrees.
