---
type: Fixed
---
- **AnimatedTooltip describes its trigger** (#1053) - while the tooltip
  shows, the trigger's `aria-describedby` points at it (after any id the
  trigger already had), so screen readers announce the tooltip text when the
  trigger gets focus. Each tooltip has its own id, so a row of tooltips
  describes each trigger with its own text. Works when the child is a single
  element. No visual or API change.
