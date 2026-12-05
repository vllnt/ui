---
type: Fixed
---
- **SearchDialog and ModelSelector search fields have their own names**
  (#947) - the SearchDialog field was named "Command Menu", the dialog's
  hidden title, and the ModelSelector field shared the name "Models" with its
  list. The fields are now named `"Search"` and `"Search models"` through
  `aria-label`, and the new `searchAriaLabel` prop overrides it (for example
  to translate it), as in Combobox and MultiSelect. The dialog and the model
  list keep their names. The SearchDialog results list (without
  `docsSearch`) follows its field, so its name changes from "Command Menu"
  to "Search"; update tests that query that list by name. Existing props are
  unchanged.
