---
type: Added
---
- **`docs/llms.txt` and a page for every exported component** (issue #722) -
  the package ships `docs/llms.txt`: the conventions (install and peers, styles
  and the Tailwind preset, root and subpath imports, the `optimizePackageImports`
  note for Next.js with webpack, theming tokens, `cn` and `cx`) and a relative
  link to every component page. Each page, `docs/components/<name>.md`, is named
  after the component's subpath `@vllnt/ui/<name>` and gives both imports
  (subpath and root) with every value and type the component exports (types as
  `type X`, issue #900), props, variants, the story names (states) and an
  example. Types in the props and field tables are written out in full with
  plain `<` and `>`, never as HTML entities such as `&lt;` (issue #900).
  The pages no longer carry the site install command or links to the latest
  source. The 74 components that had no Storybook docs page now have one, with
  an example taken from their stories, and packing fails when an exported
  component has no page. The root `llms.txt` now links `docs/llms.txt` instead
  of listing the components. The JavaScript bundles do not change.
