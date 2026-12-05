---
type: Fixed
---
- **A folded `Sidebar` section leaves the tab order and the accessibility
  tree** (#983, #974) - its links stayed focusable and announced because the
  `grid` class beat the `hidden` attribute. The folded region is now `inert`,
  so the fold still animates. The section toggle exposes `aria-expanded` and
  `aria-controls`, which points at the region. No API or visual change.
