---
type: Added
---

- `@vllnt/ui-core` exports `inputIntents`, the list `activate`, `dismiss`,
  `next` and `previous`, next to the `InputIntentName` type it already
  exported. A tool that checks the `intents` of a component contract can read
  the valid names from the root entry. Before, it had to import `./spatial`
  for them. `./spatial` still exports the same list.
