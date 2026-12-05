---
type: Added
---
- **Input mode, `HIT_AREA` and `HIT_AREA_DENSE`** (issue #849) - the theme
  CSS (`styles.css` and `themes/default.css`) reads
  `data-input="pointer" | "touch" | "spatial"` on the root and sets
  `--target-min` to 24, 44 or 60 px (`--size-target-pointer`, `-touch`,
  `-spatial`). With no attribute, or a value that is none of the three, a
  coarse pointer means touch, as before; a known value wins. The
  coarse-pointer rule that raises `--size-control-xs` to 44 px is now the
  touch case, and spatial applies it too. `HIT_AREA` is the classes of a
  transparent, centred `::after` box of at least `--target-min` (24 px without
  the theme), so a control's hit area grows with the mode while its visible
  box, gaps and layout stay the same. `HIT_AREA_DENSE` holds every `HIT_AREA`
  inside an element at 24 px in every mode, for controls packed closer than a
  touch target, so a grown box never takes presses from a neighbour.
