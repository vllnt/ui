---
type: Changed
---

- **RadialMenu labels sit outside their circles** (#679), as OrbitalMenu's do,
  on the line from the centre of the ring through the item. A neighbouring
  circle no longer covers a label. The labels are outside the ring's own box,
  so leave room around the menu. RadialMenu now runs on the ring helpers it
  shares with OrbitalMenu, and its behaviour is otherwise unchanged. A hovered,
  focused or waiting item now rises above its neighbours, and an item with
  `aria-pressed` is styled as pressed. `diagnoseChildren` is exported only so
  the registry copies of the menus can import it. It is `@internal` and not
  supported API.
