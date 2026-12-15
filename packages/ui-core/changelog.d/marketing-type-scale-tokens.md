---
type: Added
---

- `tokens.json` and `designTokens` gain `typography.scales`, which holds the
  marketing type scale: a `viewport` range from 390 to 1280, a `lineHeight` of
  1.2, a heading `fontWeight` of 600 and a `min` and `max` rem size for
  `display` and `h1` to `h4`. `@vllnt/ui` draws it with
  `data-type-scale="marketing"`. The core `typography.scale` is unchanged, and
  the Penpot and native outputs still read only that core scale.
