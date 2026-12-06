---
type: Fixed
---
- **`Map2D` keeps mapped markers and shows labels on focus and tap** (#1012) -
  markers passed as a mapped array (`items.map(...)`) were dropped; they now
  render. A marker label now shows while the pointer or focus is on the
  marker, so a tap, a click, a scripted focus or pointer event shows it, not
  only CSS hover. Escape still hides it. `useHoverDismiss` also returns
  `open`.
