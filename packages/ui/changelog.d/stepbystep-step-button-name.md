---
type: Fixed
---
- **Interactive `StepByStep` step buttons have a name** (#1040) - a
  completed step's button held only a check icon, so screen readers
  announced "button", and a pending one read just its number. Each button
  now carries hidden text with the step number, title and state, for
  example "Step 1, Install, completed". The visible output is unchanged. No
  API change.
