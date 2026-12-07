---
type: Fixed
---
- **`NavbarSaas` links and the `FloatingToolbar` red action keep AA contrast
  on glass** (#1121) - both parts now draw the dense glass tint, so the
  inactive `NavbarSaas` links (`text-foreground/60`) keep 4.5:1 over a white,
  grey or black backdrop. The `FloatingToolbar` destructive action text is
  `red-800` in light mode (was `red-700`). Solid rendering is unchanged
  except that darker red. With glass off the tint has no effect.
