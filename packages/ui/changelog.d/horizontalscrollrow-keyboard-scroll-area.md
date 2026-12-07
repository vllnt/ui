---
type: Fixed
---
- **`HorizontalScrollRow` scroll area is reachable by keyboard** (#1104) - when
  the row overflows and its cards are not focusable, keyboard users could not
  reach or scroll it (axe `scrollable-region-focusable`, WCAG 2.1.1). The
  scroll area is now a focusable `role="region"` named after the row title
  ("Lessons, scrollable"), so the arrow keys scroll it. It shows the standard
  focus ring on keyboard focus only.
