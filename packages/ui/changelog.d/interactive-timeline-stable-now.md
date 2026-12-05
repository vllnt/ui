---
type: Fixed
---
- **`InteractiveTimeline` reads the clock once** (#988) - the today marker
  read `Date.now()` on every snapshot call, so React could log "The result of
  getSnapshot should be cached" or loop until "Maximum update depth exceeded".
  The first client reading is now cached, and the marker renders after
  hydration only, so server and client HTML always match. No API change.
