---
type: Changed
---
- **Shell docs say what the code does** (#770) - the site switcher renders
  `groups` in the order you give and any row can be `current`, not only a
  first row; the default theme is the vllnt theme (`maia` renders the same);
  the shell brand guard also fails on a `vllnt-` prefix and finds new shell
  parts by name. No behaviour change.
