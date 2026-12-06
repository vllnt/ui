---
type: Fixed
---
- **Completed `StepByStep` steps keep readable text** (#1093) - a ticked
  step in interactive mode faded its title and body to 60 % opacity, which
  dropped the body text to 2.43:1 in light and 3.44:1 in dark (WCAG AA needs
  4.5:1). The step now keeps full opacity: its title turns
  `text-muted-foreground` with a strikethrough, and the tick in the step
  button still marks it done. No API change.
