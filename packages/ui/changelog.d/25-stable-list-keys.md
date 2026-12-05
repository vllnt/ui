---
type: Fixed
---
- **Stable list keys** (#929) - `ChainOfThought`, `Quiz`, `SparklineGrid` and
  `KeyboardShortcutsHelp` key each row by its text and how often that text
  came before, so rows with the same title or label no longer trigger React's
  "Each child in a list should have a unique key" warning.
