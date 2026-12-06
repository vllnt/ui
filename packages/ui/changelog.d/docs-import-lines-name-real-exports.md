---
type: Fixed
---
- **Docs pages import names that `@vllnt/ui` exports** (#1070) - the
  ProgressCard page said `import { ContentCard }`, which is BlogCard's card;
  it now says `ProgressCard`, and the component's display name is
  `ProgressCard`, so the Storybook code panel shows `<ProgressCard>`. The
  Checklist, Quiz, MDXContent and ModelSelector pages no longer import parts
  the package does not export, and the MDXContent example now matches its
  props. The toast page says `icons.close: false` hides only the glyph (use
  `closeButton={false}` to drop the button). The menu look TSDoc says
  `undefined` or `null` keeps a default, and `false` (icons) or `""`
  (classes) clears it.
