---
type: Added
---
- **DataRing** (#679) draws up to four concentric `ThresholdRing`s in one
  chart. Each series is a labelled `role="meter"`, and a legend beside the
  rings says every label and value in text. The legend has `aria-hidden`, so
  assistive technology reads each series once; `legend="hidden"` renders no
  legend. A series without a `value` shows "no data yet", and the rings and
  rows keep their place when the value arrives. A `threshold` adds `, limit 80`
  to the value text. Development builds warn once about a fifth series, a
  series inside a Fragment or wrapper, and a `size` too small for its series.
  `@vllnt/ui-native` ships the same props as stacked `Meter` bars, because
  rings need `react-native-svg`.
