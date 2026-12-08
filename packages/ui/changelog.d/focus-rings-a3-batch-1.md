---
type: Fixed
---
- **Keyboard focus shows a ring in nine more components** (#901) -
  `FloatingActionButton`, `PromptInput`, `Quiz`, `ToastAction` and
  `ToastClose`, `FilterBar`, `NumberInput`, `Sidebar`, `TutorialFilters` and
  `ShareDialog` now draw the `--ring` focus ring (2 px plus offset) on
  keyboard focus, on every button, link and field. Some drew nothing, others a
  ring on any focus, including a mouse click. `PromptInput` and `NumberInput`
  ring the field box while their text field has keyboard focus. The `Sidebar`
  overlay's ring is inset, so it stays on screen.
