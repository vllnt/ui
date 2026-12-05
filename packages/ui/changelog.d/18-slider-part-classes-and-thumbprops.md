---
type: Added
---
- **`Slider` part classes and `thumbProps`** (#752) - `controlClassName`,
  `trackClassName`, `rangeClassName` and `thumbClassName` are merged into each
  part's default classes, and `thumbProps` (an object, or a function of the
  thumb's index) passes extra props, such as `data-*` or `aria-describedby`, to
  every thumb; each replaces the same attribute the slider sets on that thumb.
  Without them, the slider renders as before.
