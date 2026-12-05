---
type: Fixed
---
- **`ThemeSwitcher` shows keyboard focus on the active swatch** (#918) - the
  active swatch already wore the focus ring, so tabbing onto it changed
  nothing (WCAG 2.4.7). Focus is now a 2 px `ring`-coloured outline 4 px
  outside the swatch, on every swatch, and it stays visible in forced-colors
  mode, where box-shadow rings are dropped. No API change.
