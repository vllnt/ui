---
type: Fixed
---

- **Status icons keep 3:1 contrast on their pill or bar** - a `StatusIndicator`
  with an `icon` keeps its tone tint instead of turning neutral, and the icon
  reads at 3:1 or more in every tone, variant, theme and mode (on a `solid`
  pill it takes the pill's text colour; it was 1.8:1 to 2.9:1 in the default
  dark theme). The `Banner` `success` and `warning` icons, bar tint and border
  now come from the `success` and `warning` theme tokens, so the `warning` icon
  rises from 2.95:1 to 5.3:1 in the default light theme.
