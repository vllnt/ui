---
type: Fixed
---
- **The `InteractiveTimeline` axis labels run to the end date** (#1028) - on
  some spans and zoom levels the date labels stopped well before the end of
  the axis, leaving the rest of it unlabelled (for example the last 105 days
  of a 317-day span at ×32 zoom). The axis now keeps adding labels until it
  reaches the end date, which is always labelled. Spans whose labels already
  reached the end keep the same labels. Labels stay at least 80 px apart,
  including over a 23-hour daylight-saving day. An axis wider than 61,440 px
  (about 1,920 px at ×32 zoom) now spaces its labels further apart, so it
  draws at most about 770 of them. No API change.
