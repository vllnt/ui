---
type: Fixed
---
- **The Combobox and MultiSelect search fields have a name** (#942) - the
  search input only had a placeholder, so screen readers announced an
  unnamed textbox. It is now named `"Search options"` through `aria-label`,
  and the new `searchAriaLabel` prop overrides it (for example to translate
  it), the same way DataTable names its search field. Existing props are
  unchanged.
