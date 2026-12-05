---
type: Changed
---
- **Text fields, Select, Tabs, SegmentedControl, TagGroup and `Link` lg follow
  the input mode** (issue #849, wave 2) - nothing changes with a fine pointer.
  - `Input`, `NativeSelect` and `SelectTrigger` get `min-height:
    var(--target-min)`, so they are 44 px tall with `data-input="touch"` or a
    coarse pointer and 60 px with `data-input="spatial"` (40 px before). An
    `<input>` or `<select>` cannot draw the invisible `::after`, and the
    Select trigger grows with them so a form row stays aligned. A `Button`
    next to a field stays 40 px: align the row with `items-center`, as
    `SearchBar` and the `OrderSummary` promo row now do; the inline
    `NewsletterSignup` button grows with its field instead. `Textarea` is
    already 80 px and does not change.
  - A smaller `h-*` class on `Input`, `NativeSelect` or `SelectTrigger` no
    longer wins on touch or in spatial: the field is still at least
    `--target-min` tall (an `InlineInput`, `h-7`, grows to 44 px while you
    edit on a phone). Pass `min-h-0` to opt out.
  - `ThemeBar` drops its own `min-h-9` and coarse-pointer `min-h-target`,
    which overrode the segment size: its segments now follow the input mode
    (36 px with a mouse, 44 px on touch, 60 px in spatial).
  - `TabsTrigger` and `SegmentedControlItem` grow their visible box the same
    way, at least `--target-min` tall and wide: tabs and segments sit edge to
    edge, and the tab list clips anything outside it. They are `position:
    relative` with a transparent `::after` over their own box (the new
    exported `HIT_AREA_SELF`), so a rounded tab or segment at exactly the
    target size still takes presses in its corners, and an `underline` tab is
    1 px taller because the list clips the pixel it lays over the list border.
  - `Link` `size="lg"` carries `HIT_AREA`: 60 px across in spatial, where its
    `h-control-xs` box is 44 px. `SiteFooter` keeps its stacked link lists at
    the pointer size with `HIT_AREA_DENSE`.
  - `TagGroup` carries `HIT_AREA_DENSE` and the tag and remove buttons carry
    `HIT_AREA`: tags wrap 8 px apart, so they reach 24 px in every mode. A
    one-line tag's button was 20 px tall before.
