---
type: Fixed
---
- **PromptTemplates fits narrow columns** (#1054) - the "Use template" button
  no longer spills out of its card. The grid now picks its column count from
  the width of the component, not the window, so a narrow `PromptTemplates`
  shows one card per row. The button moves below the variable count when the
  row is too tight, and a long `labels.use` is cut short with an ellipsis (the
  full text stays the button's name and shows on hover).
