---
type: Fixed
---
- **Interactive `StepByStep` announces completed steps and progress**
  (#1098) - a completed step's heading now carries hidden ", completed"
  text, so screen readers hear the state when they move by headings. The
  "N/M completed" counter sits in a polite live region (`role="status"`), so
  ticking a step is announced. The title heading now uses the `as` prop, as
  it already did in non-interactive mode. The new optional
  `labels.completed` localizes the hidden text. The visible output is
  unchanged.
