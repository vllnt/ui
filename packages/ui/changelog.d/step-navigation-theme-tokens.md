---
type: Fixed
---
- **`StepNavigation` follows the theme** (#1041) - the bar, its top border,
  the step counter and the button hover used fixed grey, white and black
  colours, so a theme or preset did not change them. They now use the
  `background`, `border`, `muted-foreground` and `accent` tokens. With the
  default theme the bar looks almost the same: the step counter is a little
  lighter in light mode, and the button hover is a little lighter in dark
  mode.
