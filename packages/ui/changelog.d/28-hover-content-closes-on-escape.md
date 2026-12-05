---
type: Fixed
---
- **Hover content closes on Escape** (issue #850) - WCAG 1.4.13 asks that
  content shown on hover or focus can be dismissed without moving the
  pointer. Escape now hides the `MapMarker` popup, the `InteractiveTimeline`
  event tooltip and the `PrimarySourceAnnotation` tooltip until the pointer
  or focus comes back, clears the `ChoroplethMap` region readout, closes the
  hover-opened `SocialFAB` panel (`onClose` gets `"escape"`) and closes the
  hover-opened `ThemeToggle` menu, which ignored Escape while the pointer
  was on it. `MapMarker` and `PrimarySourceAnnotation` still call your
  `onPointerEnter`, `onPointerLeave`, `onFocus` and `onBlur`. No API change.
