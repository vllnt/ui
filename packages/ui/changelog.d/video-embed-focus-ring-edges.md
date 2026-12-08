---
type: Fixed
---
- **VideoEmbed keeps its keyboard focus ring correct in two more cases**
  (#1177) - a player rendered into another document (a portal into a
  same-origin iframe) shows the ring when Tab reaches it, and a click on the
  page followed at once by a click on a player no longer leaves a ring on it.
