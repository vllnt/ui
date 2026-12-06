---
type: Fixed
---
- **Compound components keep mapped slot children in their slot** (#1016) -
  `PrimarySourceViewer`, `ChoroplethMap`, `MapTimeline` and `AgentActivity`
  now place children passed as a mapped array (`items.map(...)`) next to
  other children in the right slot. Before, `PrimarySourceViewer` and
  `ChoroplethMap` dropped them, a mapped `MapTimelineControls` rendered in
  the map instead of the footer, and a mapped `AgentStepDetail` rendered in
  the step header instead of the collapsible details. A fragment
  (`<>…</>`) still does not work as a slot wrapper; the docs now say so.
