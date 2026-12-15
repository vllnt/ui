---
type: Added
---

- **`Banner` `neutral` variant and `layout="card"`** - `neutral` is for a state
  with no tone, such as "unknown" (`role="status"`; it shares the `info`
  surface today). `layout` takes `bar` (the default, a full-width band) or
  `card`, a contained block with a border on every side and rounded corners,
  the same `layout` axis as `CookieConsent`.
- **`statusIcons` and `StatusIndicator` `showIcon`** - `statusIcons` maps each
  `StatusIndicator` tone to an icon: `success` to a check, `warning` to an
  alert, `danger` to a cross, `info` to an info mark and `neutral` to a
  question mark. `showIcon` draws the glyph in place of the dot, so a state
  does not rest on colour alone, and an `icon` you pass still wins. A `Banner`
  takes the same glyphs through its `icon` prop.
