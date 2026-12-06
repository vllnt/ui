---
type: Fixed
---
- **A Combobox pick with Enter no longer opens a tooltip around the trigger**
  (#1017) - the pick gave focus back to the trigger with a plain `focus()`,
  which counted as focus from the keyboard, so a `Tooltip` or `HoverCard`
  around the trigger opened. Focus now goes back as it does when any popup
  closes, and the new `restoreFocus(element)` helper does the same for your
  own popups. Focus from Tab still opens them.
