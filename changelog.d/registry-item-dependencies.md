---
type: Fixed
---
- **A registry install builds with pnpm** (#1133) - each `/r/<name>.json` item
  lists every package its file imports in `dependencies`, at the range
  `@vllnt/ui` declares: `command` now brings `@ui-sdk/react@0.1.0-beta.23` and
  `lucide-react`, so `shadcn add` followed by `tsc` and `next build` passes on a
  fresh Next 16 app. `code-block` also adds `@types/react-syntax-highlighter` to
  `devDependencies`. `registry:integrity` fails when a file imports a package
  its item does not list.
