---
type: Fixed
---
- **The `InteractiveTimeline` axis labels run to the end date and fit inside
  the axis** (#1028) - on some spans and zoom levels the date labels stopped
  well before the end of the axis, leaving the rest of it unlabelled (for
  example the last 105 days of a 317-day span at ×32 zoom). The axis now
  keeps adding labels until it reaches the end date, which is always
  labelled. The first and last labels were centred on the axis edges and cut
  in half; they now align to the edge, so the whole date shows, and a label
  that would collide with them is left out. Labels keep enough room for the
  viewer's date format (at least 80 px, more for longer formats such as
  pt-BR `01 DE JAN. DE 2024`), including over a 23-hour daylight-saving day. An axis wider than 61,440 px
  (about 1,920 px at ×32 zoom) now spaces its labels further apart, so it
  draws at most about 770 of them. No API change.
