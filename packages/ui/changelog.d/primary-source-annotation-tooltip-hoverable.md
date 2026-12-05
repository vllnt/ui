---
type: Fixed
---
- **The `PrimarySourceAnnotation` tooltip stays open under the pointer**
  (#979) - WCAG 1.4.13 asks that content shown on hover can be hovered. The
  note closed as soon as the pointer left the annotation, so it could not be
  reached. The pointer can now cross onto the note and it stays open, and
  Escape still hides it without moving focus. It looks the same, and
  `aria-describedby` still points at it. While hovered, the open note takes
  the pointer, so it covers what sits under it until the pointer leaves; a
  note opened by keyboard focus never blocks the mouse. No API change.
