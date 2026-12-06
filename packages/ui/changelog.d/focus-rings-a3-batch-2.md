---
type: Fixed
---
- **Keyboard focus shows a ring in nine further components** (#1038) -
  `AnimatedTabs`, `AnimatedTestimonials`, `CardFlip` (click mode),
  `Checklist`, `EraFigure` links, `MagneticButton`, `ObjectHandle`, the
  collapsible `PropertySection` title and `ShareSection` links now draw the
  `--ring` focus ring (2 px plus offset) when you reach them with the
  keyboard. Before, they showed only the browser's default outline, or
  nothing.
