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
  the FAB's own buttons keeps them open, and so does a mouse press on one of
  them: Safari and macOS Firefox move no focus onto a pressed button, and the
  FAB no longer closes under the press before the click lands. At a mobile width
  nothing changes: the panel closes with its toggle or its backdrop.
