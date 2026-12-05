---
type: Breaking
---
- **`FlowDiagram` styles move to `@vllnt/ui/flow-diagram.css`** (#995) -
  `@vllnt/ui/styles.css` no longer imports the `@xyflow/react` stylesheet, so
  an app that does not render `FlowDiagram` loads 15.9 KB less render-blocking
  CSS on every page (gzip 7.3 KB to 4.8 KB). An app that renders `FlowDiagram`
  adds `import "@vllnt/ui/flow-diagram.css";` once, next to its `styles.css`
  import, or the diagram renders unstyled (see the
  [migration guide](https://github.com/vllnt/ui/blob/main/packages/ui/MIGRATION.md)).
  A registry install is not affected: the copied source imports the styles.
