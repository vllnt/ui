---
type: Fixed
---
- **`RightDock` scroll area is reachable by keyboard** (#1111) - when nothing
  inside the dock was focusable, keyboard users could not reach or scroll it
  (axe `scrollable-region-focusable`, WCAG 2.1.1). The scrolling body is now a
  focusable `role="region"` named "Panel content", so the arrow keys scroll
  it, with a focus ring on keyboard focus only. A new `labels.region` prop
  localizes the name; `RightDockLabels` is exported from the package root.
