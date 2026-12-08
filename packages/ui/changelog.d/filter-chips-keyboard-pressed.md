---
type: Fixed
---
- **FilterBar and TutorialFilters chips work from the keyboard** (#1051) - tag
  chips are now buttons that Tab reaches and Enter or Space toggles. Tag chips
  and difficulty options report their state with `aria-pressed`, show a check
  mark when selected (so colour is not the only cue) and draw the focus ring.
  Each set of chips is a group named by its label.
