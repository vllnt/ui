---
type: Added
---
- **DataRing** (#679) draws up to four concentric `ThresholdRing`s in one
  chart. Each series is a labelled `role="meter"`, and a legend beside the
  rings says every label and value in text. A series without a `value` shows
  "no data yet" and keeps its place. `@vllnt/ui-native` ships the same props as
  stacked `Meter` bars, because rings need `react-native-svg`.
