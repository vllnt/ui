# Changelog fragments

Each PR with a user-facing change adds one file here instead of editing `## [Unreleased]` in `../CHANGELOG.md`. Two PRs never touch the same lines, so they merge without changelog conflicts.

```md
---
type: Fixed
---
- **The DataTable search field has a name** (#927) - what changed, for a consumer.
```

- **Name:** `<slug>.md`, lowercase kebab-case, for example `datatable-search-name.md`.
- **`type`:** one of `Breaking`, `Changed`, `Added`, `Removed`, `Deprecated`, `Fixed`, `Security`. Nothing else goes in the front matter.
- **Entry:** one or more list items (`- `) in the house style of `../CHANGELOG.md`, wrapped at about 80 columns.
- **Order:** entries sort by file name within their section. The `NN-` files came from the hand-written `[Unreleased]` and keep its order.

`../CHANGELOG.md` keeps `## [Unreleased]` empty. The site, the site content archive and each canary tarball show the fragments rendered under it, one heading per type.

| Command (repo root) | What it does |
|---|---|
| `pnpm changelog:preview` | Print the `[Unreleased]` section that readers will see |
| `pnpm changelog:check` | Fail on a hand-edited `[Unreleased]` or a bad fragment (CI runs the same check in `apps/registry/lib/changelog-structure.test.ts`) |
| `pnpm changelog:assemble <x.y.z>` | Release PR only: fold every fragment into `## [x.y.z] - <today>` and delete them |

The root `changelog.d/` works the same way for `CHANGELOG.md` (site, feeds and GitHub Release notes), where entries have no blank line between them.
