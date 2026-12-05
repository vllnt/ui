---
type: Changed
---
- **Interactive atoms grow their hit area with the input mode** (issue #849) -
  `Button` and `Toggle` (and `buttonVariants`, `toggleVariants` except
  `variant: "unstyled"`) now carry `HIT_AREA`, so they are `position:
  relative` and draw a transparent `::after`; `Switch` and the `Slider` thumb
  move from the fixed 24 px box to `HIT_AREA`. Nothing changes with a fine
  pointer. With `data-input="touch"` or a coarse pointer each accepts presses
  across 44 px, and with `data-input="spatial"` across 60 px. Controls that
  sit next to each other keep 24 px in every mode: `Calendar`, `ToggleGroup`,
  `Toolbar` and `ButtonGroup` carry `HIT_AREA_DENSE`, and `Checkbox`,
  `RadioGroupItem` and the `Rating` stars keep `HIT_AREA_24`. A row of your
  own controls closer than 44 px apart (icon buttons at `gap-1`, say) needs
  `HIT_AREA_DENSE` on the row. A button you position yourself keeps your
  `absolute`, `fixed` or `sticky` class when it goes through `cn`; a parent
  with `overflow: hidden` clips the larger area.
