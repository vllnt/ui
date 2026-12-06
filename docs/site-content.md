# Site content contract

The component site is a separate app. It does not read this repository's layout, install its dependencies or run its tooling. It downloads one archive, built by CI from a tagged commit, and reads files from it.

This page is the contract for that archive: what it holds, how it is versioned, how to verify it and where to download it.

## Build it locally

```sh
pnpm site:content <outDir>                     # the content folder only
pnpm site:content <outDir> --archive <distDir> # plus the archive and its .sha256
```

The command runs `registry:build` (shims, `shadcn build`, the metadata stamp and the component metadata), then copies what the site needs into `<outDir>` and writes `manifest.json` last. It needs no network access. `<outDir>` must be missing or empty. Relative paths resolve from the repository root.

The output is reproducible. The build stamps the commit time (`SOURCE_DATE_EPOCH`) into `r/registry.json` `generatedAt`. The archive has sorted entries, owner 0, mode 0644, the commit time as mtime and no gzip timestamp, so the same commit gives the same archive bytes. Packing needs GNU tar; set `TAR` to use another binary, such as `gtar` on macOS.

## Files

All paths are relative to the archive root. There is no top-level folder.

| Path | What | Source in this repo |
|---|---|---|
| `manifest.json` | Schema version, package versions, commit, every other file with its sha256 and size | generated |
| `r/registry.json`, `r/<name>.json` | The shadcn registry index and items, byte for byte what `registry:build` writes to `apps/registry/public/r` (served as `/r/*.json`) | `shadcn build` + `stamp-registry-metadata.ts` |
| `r/native/registry.json` | The validated native registry, as `/r/native/registry.json` serves it | `packages/ui-native/registry.json` |
| `r/design.json` | The design tokens, as `/r/design.json` serves them | `packages/design/tokens.json` |
| `metadata/component-metadata.json` | Per component: title, description, category, platforms, story ids (`defaultStoryId`, `stories[].id`) | `generate-component-metadata.ts` |
| `metadata/component-slugs.json` | Every component page slug | `generate-component-metadata.ts` |
| `metadata/demos.json` | Every animated demo story: component slug, story id, title, approximate loop length ([Demos](#demos)) | `generate-component-metadata.ts` |
| `metadata/exports.json` | Every public `@vllnt/ui` export name, sorted | `packages/ui/src/index.ts` |
| `content/components/<slug>/{en,fr}.mdx` | Component docs pages | `apps/registry/content/components` |
| `components/<folder>/{meta,examples,props}.json` | Per-component metadata files, only where they exist | `packages/ui/src/components/<level>/<folder>` |
| `source/web/<name>.tsx` | Web source shown on the component page, for each registry item that has its own source file (a deprecated alias such as `jarvis-dock`, replaced by `command-dock`, has none) | `packages/ui/src/components` |
| `source/native/<name>.tsx` | Native source, one per native registry component | `packages/ui-native/src/components` |
| `native/registry.json`, `native/parity.json` | Native registry and parity contract, as committed | `packages/ui-native` |
| `DESIGN.md` | Design guide (`/DESIGN.md`) | repo root |
| `CHANGELOG.md`, `ui/CHANGELOG.md` | Repository and `@vllnt/ui` changelogs, with the pending `changelog.d/` fragments rendered into `[Unreleased]` | repo root, `packages/ui` |
| `ui/themes/presets.css` | Theme presets | `packages/ui/themes` |
| `design/tokens.json` | Design tokens, as committed | `packages/design` |

## Demos

`metadata/demos.json` lists every story tagged `demo`, sorted by component slug, then story id:

```json
[
  {
    "component": "dropdown-menu",
    "durationMs": 7000,
    "id": "overlay-dropdownmenu--demo",
    "title": "Dropdown Menu demo"
  }
]
```

- `component` is the component page slug, as in `metadata/component-slugs.json`.
- `id` is the Storybook story id. It is also listed in that component's `stories` in `metadata/component-metadata.json`.
- `title` names the demo, for the iframe `title` attribute.
- `durationMs` is the approximate length of one loop in milliseconds, as the story declares it. Use it as a hint, for example to decide when to load the next demo, never as an exact time.

A demo plays only in demo mode: embed `iframe.html?id=<id>&viewMode=story&globals=demo:true` from the same Storybook the site already uses for previews, and load it lazily (on view or on click). In that mode a cursor walks through the component and the story loops after a short hold. Without `globals=demo:true` the story runs its steps once at full speed and stops on its end state.

The demo handles accessibility itself:

- Under `prefers-reduced-motion: reduce` it shows the end state and does not loop.
- A "Pause demo" button, first in the tab order, stops the loop (WCAG 2.2.2). Tabbing from the page into the frame pauses too, as does any real key or pointer press in the frame. "Play demo" starts it again from the first step.
- The loop runs only while the frame is on screen and the page is visible. Scrolled away or in a background tab, it stops at once, cursor included; back in view, it starts over.
- It never takes focus from the page around it and never scrolls that page, so a visitor typing in a field or scrolling on the site is not interrupted.

## Manifest

```json
{
  "files": [
    { "path": "CHANGELOG.md", "sha256": "<hex>", "size": 12345 }
  ],
  "packages": {
    "@vllnt/ui": "0.5.0",
    "@vllnt/ui-core": "0.1.0",
    "@vllnt/ui-native": "0.1.0"
  },
  "schemaVersion": 1,
  "source": { "commit": "<40-char git SHA>" }
}
```

- `files` lists every file in the archive except `manifest.json`, sorted by path, and nothing else.
- `packages` holds the package versions in the built tree. On the canary channel `@vllnt/ui` is the published canary version, such as `0.5.0-canary.sha1234567`.
- `source.commit` is the commit the archive was built from.

## Versioning

`schemaVersion` is an integer, currently `1`. It goes up on any breaking change:

- a file is moved, renamed or removed, or stops being emitted for some items;
- a manifest field is removed, renamed or changes meaning;
- a file changes format, such as JSON becoming another shape at the top level.

Adding files or manifest fields is not breaking and keeps the version. The content of the files (new components, edited docs) changes with every release and is not a schema change.

## Where to download it

| Channel | Release | Assets |
|---|---|---|
| Stable | `v<version>` (each stable `@vllnt/ui` release) | `ui-site-content-<version>.tar.gz`, `ui-site-content-<version>.tar.gz.sha256` |
| Canary | `canary` (one rolling prerelease) | `ui-site-content-<canary version>.tar.gz` and its `.sha256` |

The publish workflow attaches the assets in a separate job after the npm publish succeeds. A failure there never changes the npm publish.

- **Stable:** the asset is added to the existing `v<version>` release and never replaced, except by a re-run that rebuilds the same bytes.
- **Canary:** each canary publish moves the `canary` tag to its commit, uploads the new archive, then deletes the older `ui-site-content-*` assets. The canary only refreshes when `@vllnt/ui` publishes a canary (a push to `main` that touches the publish paths). Those paths include `apps/registry/content/**`, so a docs-only change publishes a canary and refreshes the archive.
- **`canary` is a moving tag.** In a clone of this repository, `git fetch --tags` can report `would clobber existing tag` for it; use `git fetch --tags --force`, or ignore that tag.

Pin a ref by choosing the release: production uses the latest stable `v<version>`, a preview uses `canary`. For example, with the GitHub CLI:

```sh
gh release download v0.5.0 -R vllnt/ui -p 'ui-site-content-*'
gh release download canary -R vllnt/ui -p 'ui-site-content-*'
```

The canary job uploads the new archive before it deletes the old one, so a download in that window can get two. A canary download must give exactly one `ui-site-content-*.tar.gz` (and its `.sha256`); otherwise retry after a short wait, or fail the build.

## Verify before use

The site build must fail on any mismatch:

1. Check the archive against its checksum file: `sha256sum --check --strict ui-site-content-<version>.tar.gz.sha256`.
2. Extract it and read `manifest.json`. Fail unless `schemaVersion` is the one the site supports.
3. Optionally check each file in `files` against its `sha256` and `size`, and that `packages["@vllnt/ui"]` is the version you asked for.

## Not in the archive

Site-only content (home, philosophy, comparisons, templates, use cases, SEO copy, UI messages) belongs to the site and is not part of this contract.
