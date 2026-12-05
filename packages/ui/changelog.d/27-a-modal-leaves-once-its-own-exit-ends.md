---
type: Fixed
---
- **A modal leaves once its own exit ends** (#826) - closing a `Dialog`,
  `AlertDialog`, `Sheet`, `Drawer`, `CommandDialog`, `KeyboardShortcutsHelp`,
  `TableOfContentsPanel` or the `FlowDiagram` fullscreen view waited for
  every finite animation inside the panel, so a progress bar filling over
  20 s kept the closing panel and its veil in the page for 20 s. ui-sdk asks
  the closing popup for the animations of its whole subtree; the panel and
  the veil now answer with their own animations only (and `::backdrop`), as
  Radix did. The panel's own exit still plays; a zero, reduced-motion or
  missing exit still ends at once, and an endless spinner inside never held
  it. New experimental ref helper `waitForOwnExit` for a panel built on the
  ui-sdk dialog parts directly; it is temporary and is removed once ui-sdk
  waits for the element's own exit only (#826 option 1). No API change for
  existing components.
