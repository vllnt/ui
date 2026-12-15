# Renderer styles

`pnpm renderers test styles` resolves Badge's shared recipe and compiles a standalone stylesheet into a disposable directory. The test uses the workspace's Playwright Chromium. The build uses `packages/ui/styles.css`, the web Tailwind preset and explicit renderer sources.

Load the compiled `styles.css` once per page. It applies Tailwind's global reset, the UI border and body defaults, and the shared tokens. It uses the document's light theme by default and picks up `.dark`, scoped token overrides and the standard glass opt-in and fallbacks. The font stack prefers JetBrains Mono when the host supplies the font. The app supplies CSS for any additional caller classes.

The build copies the project license, the library's third-party notices and Tailwind's license next to the stylesheet. Carry these files with the stylesheet and resolver bundle when packaging.

## Badge renderer parity

From the repository root, run `pnpm renderers verify react` to build and pack the web library, bundle an isolated React consumer, and verify the reference in Chromium. The consumer unpacks the tarball in the UI cache and links the installed React runtime and Badge dependency. Its CSS comes from the packed stylesheet and Tailwind preset. Chromium and the workspace dependencies must already be installed.

The harness checks the exact case manifest from `packages/ui/test/fixtures/renderers/react/cases.json` across desktop and narrow viewports, both themes and both glass settings. The reference-only run compares two independent mounts of the same production consumer. Target consumers provide a browser adapter implementing `mount`, `update` and `unmount`, plus a served production build and its package hash. The shared fixture page and expectations drive both sides.

Run `pnpm renderers test parity` to exercise the same assertions against deliberate faults. It reuses the existing web build when available. Set `RENDERER_PARITY_EVIDENCE` to a scratch directory to retain the result manifest and failure diagnostics in a new SHA-prefixed directory for each run. The manifest is also printed to stdout. Verification requires a clean checkout at the same commit before and after the run. A passing manifest records every case in all eight required environments. Reference-only results grant no target support.

## Package gates

Run `pnpm renderers test isolation` to pack all four private renderer manifests with disposable Badge fixtures. The gate checks the original esbuild inputs, scans packed modules and CSS, and typechecks packed declarations with only the matching peer available. It compiles packed Svelte to check the generated JS and CSS. `budgets.json` sets raw and gzip caps and baseline growth limits for the complete CSS and for the minified JS of each runtime entry.

The reported numbers cover the fixtures. As each renderer gains a production build, pass the built package directory and the original esbuild working directories and metafiles to `packRenderer` to check the actual package.

## Web Components

Run `pnpm renderers generate wc` to refresh the committed sources, `pnpm renderers check wc` to check drift, and `pnpm renderers verify wc` to build from a clean revision and compare the packed consumers. `pnpm renderers measure wc` reports minified raw and gzip bytes and the shared chunk inputs. The verifier exercises upgrade and native activation, and measures both JavaScript and CSS with the existing package gates.

Load the renderer stylesheet once and call `defineBadge()`, `defineHeading()` and `defineButton()` in a deferred browser module. Importing the package alone is safe in Node. Each element has a light-DOM root available as `element.root` after connection. The host uses `display: contents`. Author the inner native element for listeners, initial attributes and classes, for example `<vllnt-badge tone="success" dot><span title="Status">Active</span></vllnt-badge>`. Plain text also works. Boolean attributes use presence, so `dot="false"` sets `dot` and `element.dot = false` clears it.

`<vllnt-button type="submit" form="settings">Save</vllnt-button>` uses the inner button for activation and form association. The generated package is private and client-only.

Set and remove transferred attributes on the host, which supplies the inputs for rendering. This applies to Badge, Heading and Button alike: every host attribute other than the component's props and `class`, including `id`, `slot` and `data-*`, moves to the inner root. Each sync computes root attributes and classes from the host, component props and the child's original attributes and classes, with the child taking precedence. Direct edits to the root after adoption are unsupported and the next sync overwrites them. Disconnect and handoff restore the child's original attributes and classes, and reconnect reapplies the host inputs synchronously.

Set `RENDERER_PARITY_REVIEW` to a directory under the UI cache to retain paired mobile JPEGs from both themes. The pixel gate compares the original lossless screenshots.
