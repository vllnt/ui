---
type: Added
---
- **OrbitalMenu** and **OrbitalMenuItem** (#679) put a toolbar of actions on
  rings around a hub, always on screen. Eight items fill a ring and more rings
  grow outward as the list does. The toolbar is a WAI-ARIA toolbar with one tab
  stop: the arrow keys, Home and End move focus and wrap across rings, Enter and
  Space run an item, and Tab leaves. Escape and a `dismiss` intent call
  `onDismiss` and never hide the toolbar; the app decides what dismissing
  means; Escape stops at the toolbar when `onDismiss` is set, so a dialog around
  it stays open. `pressed` makes an item a toggle. The radius is pure CSS from
  `--target-min`, so it grows with `data-input`, and the first ring matches
  `polarRadius` from `@vllnt/ui-core/spatial`. Each ring past the first turns
  half a slot from the ring inside and sits a label band beyond it, so labels of
  up to seven characters stay clear of every item for one to sixteen items. An item with `tone="danger"`
  needs two voice, gesture or agent `activate` intents within 5 seconds and
  says so in a status message, in its own description and, in forced colours,
  with a dashed `Highlight` outline; a tap or a key runs it at once. A pressed
  item fills with the primary colours. The shared ring
  helpers (`useDangerGate`, `useRingIntents`, `ringItem`, `RingFace`,
  `ringConfirmation`) are exported for the next ring component.
  `@vllnt/ui-native` ships the same props.
