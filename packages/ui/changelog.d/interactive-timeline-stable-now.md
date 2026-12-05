---
type: Fixed
---
- **`InteractiveTimeline` gives React a stable clock** (#988) - the today
  marker read `Date.now()` on every snapshot call, so React could log "The
  result of getSnapshot should be cached" or loop until "Maximum update depth
  exceeded". The marker now holds one reading, refreshes it every minute
  while it is mounted, and reads the clock again on the next mount. It renders
  after hydration only, so server and client HTML always match. No API change.
