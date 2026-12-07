---
type: Fixed
---
- **Props that share a name with an HTML attribute take their own type**
  (#1050) - `ViewportBookmarks` and `PromptTemplates` `onSelect`,
  `AnimatedTooltip` `content`, `InfinitePlane` `translate` and `GlobeArc`
  `from` / `to` no longer merge with the inherited HTML attribute type, so a
  handler like `setState`, a `ReactNode` tooltip or a coordinate object now
  type-checks. Runtime behaviour is unchanged.
