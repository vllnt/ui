---
type: Fixed
---
- **The `Annotation` popover is valid HTML inside a paragraph** (issue #1130) -
  the open panel renders in place, inside the `<p>` that holds the annotated
  text, and its `<div>` panel, `<p>` label and `<div>` body made React log
  DOM nesting errors (a browser closes the paragraph early, which can break
  hydration). The panel, label and body are now `<span>` elements with the
  same layout, so nothing moves on screen. No API change. Pass phrasing
  content (text, `<span>`, `<code>`) as `annotation` to keep it valid.
