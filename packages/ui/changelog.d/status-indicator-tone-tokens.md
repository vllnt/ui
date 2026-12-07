---
type: Changed
---
- **`StatusIndicator` tones come from theme tokens** (#878) - the `success`,
  `warning`, `danger` and `info` tones on every variant (`outline`, `soft`,
  `solid`), the dot (`dotVariants`) and the icon now use the `success`,
  `warning`, `destructive` and `info` tokens and their `-foreground` pairs
  instead of raw emerald, amber, red and sky classes. Soft fills are the tone at
  10% opacity and outline borders at 40%. On a `solid` pill the dot now takes
  the pill's text colour, so it no longer melts into the fill. The pills follow
  light, dark and any theme that sets these tokens. To keep soft-pill text at
  4.5:1 or more in every theme, the light Future Dusk, Synthwave, Dracula,
  Claude, Nord and Aura presets set a slightly darker `--success` (hue kept),
  and light Cyberpunk and Dracula a slightly darker `--destructive`. Visual
  change only, no API change.
