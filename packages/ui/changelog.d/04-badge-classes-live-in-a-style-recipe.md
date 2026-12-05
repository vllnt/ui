---
type: Changed
---
- **Badge classes live in a style recipe** (#739) - `badge.recipe.ts` holds
  every class Badge draws (base, variants, compound rules, defaults) as plain
  data that imports nothing, so a renderer that is not React can read the same
  classes. `Badge` resolves it with the same `cva`, then merges the result
  with `cn` (tailwind-merge), which is what lets a surface `tone` replace the
  `variant` surface; another renderer has to do both. Badge renders the same
  class names for every `variant`, `tone`, `size`, `border` and `dot`
  combination (a test checked all 2,700 when the recipe landed). The shadcn registry copies
  the recipe into the installed `badge.tsx`, so that file still carries its
  classes. No API change.
