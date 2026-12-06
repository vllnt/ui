---
type: Fixed
---
- **A label set to `undefined` keeps its default** (#1055) - passing
  `labels={{ region: undefined }}` erased the default string, so the region
  lost its accessible name, and an `undefined` function label threw. Each label
  now falls back to its default when it is `undefined` or `null`. Fixed in
  `AIArtifact`, `AISidebarProvider`, `AutoReload`, `BottomActivityStrip`,
  `ChoroplethMap`, `CivilizationCard`, `CommandDock`, `CommentPin`,
  `ContextLens`, `FloatingToolbar`, `FollowMode`, `GanttChart`,
  `GeographyQuizMap`, `Globe3D`, `HandoffBeacon`, `HeatMapOverlay`,
  `HeatOverlay`, `HistoricTimeline`, `InfinitePlane`, `InteractiveTimeline`,
  `KnowledgeCheck`, `LiveCursor`, `Map2D`, `MapTimeline`, `Marquee`,
  `MetricCluster`, `ModelComparison`, `MultiSelectLasso`, `NewsletterSignup`,
  `ObjectInspector`, `ParallelTimeline`, `PlaybackGhost`,
  `PolicyDeliveryPanel`, `PresenceStack`, `PresenceSyncIndicator`,
  `PrimarySourceViewer`, `PromptTemplates`, `PropertySection`,
  `RelationshipInspector`, `RouteMap`, `RoutingAssignmentPanel`,
  `RunTimeline`, `RuntimeOverviewPanel`, `SearchDialog` (`scopeLabels`),
  `SelectionHalo`, `SelectionPresence`, `ShareDialogPeople`, `Slideshow`,
  `SnapGuides`, `StateBadgeOverlay`, `StickyMetric`, `StoryMap`,
  `ThreadBubble`, `ThresholdRing`, `TickerTape`, `TimelineScrubber`,
  `TransactionList.SubscriptionRow`, `TreeView`, `ViewportBookmarks` and
  `WorldBreadcrumbs`. The shared `resolveLabels(defaults, labels)` helper that
  does it is exported from the root. Default strings and rendering are
  unchanged.
