---
type: Added
---
- **`StepByStep` takes a `labels` prop** (#1045) - localize the interactive
  step button names (`toggleStep(title, stepNumber)`, default
  "Step 1, Install") and the progress counter (`progress(completed, total)`,
  default "1/2 completed"), as the native `StepByStep` already does. The
  type is exported as `StepByStepLabels`. Each step button now exposes its
  state through `aria-pressed`, so its name no longer ends in ", completed".
  The visible output is unchanged.
