---
type: Changed
---
- **Badge stories and docs page are generated** (#738) - `badge.stories.tsx`,
  `badge.mdx` and the new `badge.generated.test.tsx` are written from
  `badge.definition.ts` and carry a "Generated from" header. Story names and
  ids are unchanged, and each story renders the same HTML. The docs page now
  takes its summary, prop descriptions and defaults from the Badge contract
  in `@vllnt/ui-core`. No change to the `Badge` component.
