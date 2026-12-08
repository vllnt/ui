---
type: Fixed
---
- **Card links show keyboard focus** (#1067) - `TutorialCard`, `ProgressCard`,
  `BlogCard` (and its `ContentCard` export), and the related-content cards in
  `TutorialComplete` now show the library focus ring when reached by keyboard,
  with corners matching the card. Mouse clicks do not show the ring.
  The shared `CARD_LINK_FOCUS_RING` class string is also exported for custom
  card links.
