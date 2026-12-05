---
type: Added
---
- **`TooltipArrow`, and `Tooltip` `closeDelay` and `toggleable`** (#751) -
  `TooltipArrow` points at the trigger from the side the tooltip lands on, and
  `TooltipContent` stops clipping its children once it holds one. `closeDelay`
  keeps the tooltip open for that many milliseconds after the pointer leaves
  (default 0). `toggleable` makes a press on the trigger open and close the
  tooltip, so it opens on touch screens (default off). Without them, tooltips
  behave and look as before; `TooltipContent` carries one extra class,
  `has-[>[data-slot=tooltip-arrow]]:overflow-visible`, which applies only when
  an arrow is inside.
