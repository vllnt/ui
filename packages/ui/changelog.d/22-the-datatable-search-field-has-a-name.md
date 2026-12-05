---
type: Fixed
---
- **The DataTable search field has a name** (#927) - the search input only
  had a placeholder, so screen readers announced an unnamed textbox. It is
  now named `"Search table"` through `aria-label`, and the new
  `searchAriaLabel` prop overrides it (for example to translate it), the
  same way `ariaLabel` names each column filter. Existing props are
  unchanged.
