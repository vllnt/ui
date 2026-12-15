---
type: Changed
---

- **Spread the preset's `content` into your Tailwind 3 `content`** - Tailwind 3
  ignores a preset's `content` once the app sets its own, so classes only a
  component uses (the `Banner` status colours, for one) were missing from the
  app's CSS unless it listed the component files by hand. `uiPreset.content` is
  now typed as a `string[]` of absolute globs over the installed package, so
  `content: ["./app/**/*.{ts,tsx}", ...uiPreset.content]` works wherever the
  package is installed. The installation docs show the pattern.
