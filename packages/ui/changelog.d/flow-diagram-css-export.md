---
type: Breaking
---
- **`FlowDiagram` styles move to `@vllnt/ui/flow-diagram.css`** (#995) -
  `@vllnt/ui/styles.css` no longer imports the `@xyflow/react` stylesheet, so
  an app that does not render `FlowDiagram` loads 15.9 KB less render-blocking
  CSS on every page (`styles.css` with its imports, minified: 43.9 KB to
  28.0 KB; gzip 7.3 KB to 4.8 KB). An app that renders `FlowDiagram` adds
  `import "@vllnt/ui/flow-diagram.css";` once, next to its `styles.css`
  import, or the diagram renders unstyled (see
  [MIGRATION.md](./MIGRATION.md)). A registry install is not affected: the
  copied source imports the styles itself.
  `pnpm -F @vllnt/ui size` now also fails when `styles.css` with its imports
  grows past its budget in `scripts/size-budget.json`.
