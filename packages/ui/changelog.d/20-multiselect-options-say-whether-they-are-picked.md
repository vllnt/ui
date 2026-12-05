---
type: Fixed
---
- **MultiSelect options say whether they are picked** (#951) - an option's
  `aria-selected` followed the highlight, so a screen reader announced a
  picked option as not selected once the highlight moved on. `CommandItem`
  now keeps an `aria-selected` you pass, while the highlight moves, and
  MultiSelect passes whether each option is picked. Without that prop,
  `aria-selected` still follows the highlight, as in cmdk. The highlight
  colour now comes from `data-selected`, which follows the highlight as
  before, so it looks the same.
