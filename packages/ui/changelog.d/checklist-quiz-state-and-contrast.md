---
type: Fixed
---
- **Checklist and Quiz tell screen readers what is picked** (#973) - each
  `Checklist` row is now a checkbox that reports whether it is ticked, and the
  `Quiz` options are a radio group, named by the question, whose options
  report which one is picked. Before, both were plain buttons, so a screen
  reader could not tell a ticked row or the picked answer. In a `Quiz`, Tab now
  stops once on the options, and the arrow keys move the choice, like any
  radio group; Enter and Space still pick an option.
- **A ticked Checklist description is readable** (#973) - the description
  under a ticked item had a contrast of 2.43:1 in light and 3.44:1 in dark,
  under the 4.5:1 WCAG AA asks for. It now uses the foreground colour inside
  the faded row, at 5.74:1 in light and 7.37:1 in dark. Nothing else looks
  different.
