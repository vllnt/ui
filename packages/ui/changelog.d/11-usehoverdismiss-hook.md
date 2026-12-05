---
type: Added
---
- **`useHoverDismiss` hook** (issue #850) - lets Escape hide content that a
  trigger shows on hover or focus, without moving the pointer or focus
  (WCAG 1.4.13). Spread its `triggerProps` on the trigger (it calls the
  trigger's own `onPointerEnter`, `onPointerLeave`, `onFocus` and `onBlur`)
  and leave out the content's hover classes while `dismissed` is true.
  Escape is only listened for while the trigger is hovered or focused.
