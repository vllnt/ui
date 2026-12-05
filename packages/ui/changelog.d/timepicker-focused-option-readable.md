---
type: Fixed
---
- **A focused TimePicker option stays readable** (#922) - the arrow keys
  move focus and select together, so the focused hour or minute is the
  selected one. Its focus style swapped the primary fill for the accent fill
  under the primary-foreground text (contrast 1.09:1 in light, 1.38:1 in
  dark). The selected option now keeps its primary fill when focused, and
  every option shows a focus ring (`--ring`) instead of a fill change alone.
  The columns gain 4 px of vertical padding so the ring is not clipped. No
  API change.
