---
type: Fixed
---
- **A `Toaster` icon set to `undefined` keeps its default** (#1062) - passing
  `icons={{ success: undefined }}` erased the default, so that toast type
  showed no icon. Each icon, the close icon included, now falls back to its
  default when it is `undefined` or `null`. Default icons and rendering are
  unchanged.
