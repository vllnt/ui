---
type: Added
---

- A component contract can list the input `intents` that run its actions as a
  key does (`activate`, `dismiss`, `next`, `previous`).
  `component-contracts.schema.json` and `validateComponentContracts` accept the
  field. An unknown name, a repeated name, an empty list or a value that is not
  a list is rejected, and the message for an unknown name lists the valid ones
  (#680).
- The `InputIntentName` type is exported from the root and from `./scene`, as
  it already is from `./spatial` (#680).
