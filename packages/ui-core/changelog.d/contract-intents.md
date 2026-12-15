---
type: Added
---

- A component contract can list the input `intents` that run its actions as a
  key does (`activate`, `dismiss`, `next`, `previous`). `component-contracts.schema.json`
  and `validateComponentContracts` accept the field and reject an unknown,
  repeated or empty list (#680).
