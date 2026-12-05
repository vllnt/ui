---
type: Changed
---
- **Presentational atoms render as server components** (#994) - `AlertPulse`,
  `Comparison`, `BeforeAfter`, `HandoffBeacon`, `InfinitePlane`,
  `LearningObjectives`, `Prerequisites`, `Summary`, `LiveCursor`,
  `MetricCluster`, `MultiSelectLasso`, `ObjectInspector`, `PlaybackGhost`,
  `PresenceSyncIndicator`, `PropertySection`, `RuntimeOverviewPanel`,
  `SelectionHalo`, `ShimmerButton`, `SnapGuides`, `StateBadgeOverlay`,
  `StickyMetric` and `ThresholdRing` no longer carry `"use client"`. A Next.js
  server component that renders one now renders it on the server and ships
  none of its code (nor `cn`) to the browser. In a client tree nothing
  changes. Markup and props are the same; event-handler props such as
  `onClick` still need a client parent, as before.
