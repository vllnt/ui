---
type: Fixed
---
- **A focused `PopoverContent` shows a focus ring** - when the panel holds no
  control, opening it or pressing Tab from the trigger moves focus onto the
  panel itself, which drew no focus indicator. The panel now shows the same
  ring as the trigger when focused from the keyboard. A mouse click shows no
  ring. `Annotation` now takes this ring from `PopoverContent`; it looks the
  same. No API change.
