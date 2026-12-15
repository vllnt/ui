# Changelog fragments (ui-core)

Fragments for `../CHANGELOG.md`, the `@vllnt/ui-core` changelog. Same format and rules as [`packages/ui/changelog.d/README.md`](../../ui/changelog.d/README.md): one `<slug>.md` per change, a `type:` front matter, entries with a blank line between them.

`@vllnt/ui-core` has its own version and tag, so a web release leaves these fragments alone. Cut this package on its own:

| Command (repo root) | What it does |
|---|---|
| `pnpm changelog:preview packages/ui-core` | Print the `[Unreleased]` section that readers will see |
| `pnpm changelog:check packages/ui-core` | Fail on a hand-edited `[Unreleased]` or a bad fragment |
| `pnpm changelog:assemble <x.y.z> packages/ui-core --date Unreleased` | Release PR only: fold every fragment into `## [x.y.z] - Unreleased` and delete them; the tag PR puts the date there |

`pnpm changelog:assemble` refuses a version that already has a section. Fold fragments that arrive after the cut into that section by hand.
