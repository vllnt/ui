---
type: Added
---
- **Copy-prompt box on component and docs pages** (#725) - the registry site
  shows two prompts to paste into a coding agent: **Explain** summarises the
  page from its markdown twin (the page URL with `Accept: text/markdown`), and
  **In my repo** finds where the component or page applies in the current
  project and sketches the smallest change, read-only (no file edits, no
  installs). The `?platform=native` variants link the native page and name
  `@vllnt/ui-native` instead of the web twin and the shadcn item. Prompts come
  from one template per page type and are translated in every site locale.
