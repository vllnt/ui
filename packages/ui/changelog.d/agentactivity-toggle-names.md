---
type: Fixed
---
- **Each `AgentActivity` details toggle names its step** (#1052) - every
  toggle was called "Show details" or "Hide details", so a screen reader read
  a list of identical buttons. The name now ends with the step's
  `AgentStepTitle`, for example "Show details Search the docs", and stays the
  same when the details open: `aria-expanded` carries that state. A `labels`
  key set to `undefined` now keeps its default instead of removing the name.
  The visible output is unchanged.
