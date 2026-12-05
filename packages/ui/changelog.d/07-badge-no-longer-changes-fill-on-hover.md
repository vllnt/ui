---
type: Changed
---
- **Badge no longer changes fill on hover** (#848) - a badge is a static
  surface, so `Badge` and `badgeVariants` drop their `hover:` fills in every
  `variant` and `tone`. Migration: when you put `badgeVariants` on a link or
  button, add `hover:bg-primary/80` (default, `tone="solid"`),
  `hover:bg-secondary/80` (secondary, soft) or `hover:bg-destructive/80`
  (destructive, `tone="danger-solid"`) to its `className`; for
  `tone="danger-tint"`, add `hover:bg-destructive/15`.
