---
type: Fixed
---
- **`SocialFAB` share platforms stay open while the mouse travels to them**
  (#1185) - the pointer can now move from the Share action to the platform
  list. Before, the list closed as soon as the pointer left Share, so only
  keyboard focus could reach it. The list now closes when the pointer leaves
  the action panel, not Share alone, so it also stays open over the other
  actions, as it does for keyboard focus.
- **`SocialFAB` closes when focus leaves it** (#1185) - Tab or Shift+Tab out of
  the FAB closes the panel and the share platforms and calls
  `onClose("blur")`. Before, they stayed open until Escape. Focus moving between
  the FAB's own buttons keeps them open. A mouse press or touch tap on a FAB
  button can move focus off the panel before the click lands. The FAB now stays
  open through that focus change so the button can run its action. At a mobile
  width the panel closes with its toggle or backdrop.
