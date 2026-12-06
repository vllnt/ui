---
type: Fixed
---
- **`InteractiveTimeline` never prints the same day twice on the axis** (#1014) -
  two neighbouring ticks could carry the same date: an end time past midnight
  added an end tick next to that day's tick, and across a DST change the fixed
  24-hour steps landed at 23:00 the day before. Ticks now step through calendar
  days in local time, and the end tick replaces the last tick when the two
  would sit closer than one label width. No API change.
