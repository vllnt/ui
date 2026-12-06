---
type: Fixed
---
- **Docs pages name what you can import** (#1076) - each component docs page
  now says which props type to import, in one line above the props table (for
  example "Props: `ContentCardProps`"), and no longer repeats that type field
  for field under `## Type Definitions`. The props tables of private parts
  that `@vllnt/ui` does not export are gone from 16 pages, including
  Checklist and Quiz. The ProgressCard example now defines `metadata`, and the
  Toast page says to leave `closeButton` off to drop the close button.
