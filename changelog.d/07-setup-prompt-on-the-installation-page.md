---
type: Added
---
- **Setup prompt on the Installation page** (#724) - one prompt to paste into
  the coding agent of a consumer app. The agent installs `@vllnt/ui` with the
  package manager of the lockfile (asking which app in a monorepo, and stopping
  to ask if a supply-chain policy blocks it, never loosening the policy),
  appends a `## @vllnt/ui` note to the app's `AGENTS.md` (asking before it
  changes an existing one) that points every later session at
  `node_modules/@vllnt/ui/docs/llms.txt`, the component pages and subpath
  imports, and copies the packaged `vllnt-ui` skill when it loads skills. The
  text is stored once and translated in every site locale; the page and its
  markdown twin show it, and `/llms.txt` links the twin.
