---
type: Fixed
---
- **`StepByStep` step headings follow the title level, and progress is
  announced without a title** (#1102) - step headings now sit one level
  below the `as` heading (`as="h2"` gives `h3` steps), capped at `h6`; the
  default stays `h3` title, `h4` steps. Interactive mode with no `title`
  still announces progress through a visually hidden polite live region.
  Screen readers now hear the counter in full words ("1 of 2 steps
  completed") while the visible "1/2 completed" stays.
