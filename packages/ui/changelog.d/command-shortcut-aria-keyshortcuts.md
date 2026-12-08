---
type: Fixed
---
- **Command shortcuts reach screen readers** (#1134) - `CommandItem` documents
  `aria-keyshortcuts` (WAI-ARIA keys such as `"Meta+P"`). When an item carries
  it, the `CommandShortcut` inside gets `aria-hidden`, so a screen reader hears
  the keys once, from the option. Without it, `CommandShortcut` stays readable
  text as before. Nothing changes on screen, and no key gets bound.
