---
type: Fixed
---
- **`CommandList` `label` names the list** (#956) - with a `CommandInput`
  present, the list's `aria-labelledby` pointed at the search field and
  outranked `label`, so `<CommandList label="Results">` was announced with
  the field's name. `label` now names the list whenever you pass it. Without
  it, the list still takes the field's name. ModelSelector now names its list
  through `label` instead of a hidden element; its list is still "Models"
  and its field "Search models".
