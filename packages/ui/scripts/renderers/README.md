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

Nothing moves off the host. Badge and Heading copy no host attribute to their root. Button mirrors a named list: the host keeps its own copy and the root gets the same value, so setting or removing one on the host through any DOM API updates the root before the call returns. Every mirrored name is an observed attribute, so there is no delayed path. The list is `disabled`, `type`, `form`, `name`, `value`, `title`, the native button inputs `popovertarget`, `popovertargetaction`, `commandfor`, `command`, `formaction`, `formmethod`, `formenctype`, `formnovalidate`, `formtarget` and `autofocus`, and the ARIA attributes `aria-label`, `aria-labelledby`, `aria-describedby`, `aria-description`, `aria-pressed`, `aria-expanded`, `aria-haspopup`, `aria-controls`, `aria-current`, `aria-disabled`, `aria-hidden`, `aria-keyshortcuts`, `aria-roledescription` and `aria-details`.

Every other attribute stays on the host for all three components, including `id`, `slot`, `part`, `exportparts`, `hidden`, `role`, `tabindex`, `data-*` and the structural `aria-live`, `aria-atomic`, `aria-relevant`, `aria-busy`, `aria-owns`, `aria-activedescendant` and `aria-flowto`. Selectors, `getElementById`, slot assignment inside a shadow root and `hidden` keep working on the custom element. Because Button's host keeps a mirrored name or description too, assistive technology and test selectors can see it on the host and on the root. In tests, query by role, as in `getByRole("button", { name: "Save" })`, not by label. Only an adopted `as-child` child can carry its own `role`, `data-*` or other unmirrored attributes, as the next paragraph explains.

Each sync computes the root's attributes and classes from the component props, `class`, the mirrored Button attributes and the child's original attributes and classes, with the child taking precedence. Direct edits to the root after adoption are unsupported and the next sync overwrites them. To change an adopted child's own attributes, detach the child from the host, edit it, and attach it again. The new attributes become the child's original ones. Disconnect and handoff restore the child's original attributes and classes, and reconnect reapplies the host inputs synchronously.

`<vllnt-button as-child>` adopts its one non-`vllnt-*` child, such as an `<a>`. Another `vllnt-*` element cannot be its root, because two hosts would write to each other. Button logs one `console.warn` and renders its own `<button>` around that element. Removing `as-child` keeps the child: it moves inside the new `<button>` with its original attributes restored, as React renders `<button><a>…</a></button>`, and setting `as-child` again adopts it once more.

`autofocus` works on connect and on upgrade, whichever of `defineButton()` or the element comes first. A new root gets its attributes before it enters the page, and a native button only autofocuses that way. The browser still honours one autofocus per page load, so a page that already focused something ignores it.

Set `RENDERER_PARITY_REVIEW` to a directory under the UI cache to retain paired mobile JPEGs from both themes. The pixel gate compares the original lossless screenshots.

## Vue

Run `pnpm renderers generate vue` to refresh the committed sources, `pnpm renderers check vue` to check drift, `pnpm renderers test vue` for the unit tests, and `pnpm renderers verify vue` to build from a clean revision and compare the packed consumers. `pnpm renderers measure vue` reports minified raw and gzip sizes per entry. The unit tests bundle the generated sources with Vue in memory and compare them with the React components, rendered to a string in Node and mounted in jsdom.

`Badge`, `Heading` and `Button` are `defineComponent` components. Props are camelCase (`asChild`), and a template may write `as-child`. Heading `level` and `size` take `3` or `"3"`. Content is the default slot, with no `children` prop. Attributes and listeners fall through to the root element, and a `ref` on a component reaches that root as `root`.

`<Button as-child>` renders the first element of its slot as the button's root, as the React renderer does. The child wins attributes, classes read button then child, styles merge, and a listener on both runs the child's first. A slot with no element renders nothing.

Server rendering and hydration are not supported. Importing the package and rendering to a string need no DOM, and the unit tests cover both, but no consumer test hydrates server markup in a browser, so the package makes no SSR or hydration claim. Use it in the browser only.

## Svelte

Run `pnpm renderers generate svelte` to refresh the committed sources, `pnpm renderers check svelte` to check drift, `pnpm renderers test svelte` for the unit tests, and `pnpm renderers verify svelte` to build from a clean revision and compare the packed consumers. `pnpm renderers measure svelte` reports minified raw and gzip sizes per entry. The unit tests compile the generated `.svelte` files in memory and compare them with the React components, mounted in jsdom and rendered to a string in Node.

`Badge`, `Heading` and `Button` are Svelte 5 components that use runes and snippets. The package ships `.svelte` sources, so the consumer's bundler compiles them: use the `svelte` export condition, which `@sveltejs/vite-plugin-svelte` sets. `@vllnt/ui-svelte` exports the three components and `mergeProps`. `@vllnt/ui-svelte/badge` is the `Badge.svelte` file itself, so it has a default export. Props are camelCase, content is the `children` snippet, and Heading `level` and `size` take `3` or `"3"`. A `ref` is a `$bindable` prop and reaches the root element, where Vue and Web Components call it `root`. Heading checks `level` in its types only, with no runtime check.

`<Button asChild>` hands its props to a `child` snippet as `child({ props })`, and the consumer spreads them on one element: `{#snippet child({ props })}<a {...mergeProps(props, { href })}>Open</a>{/snippet}`. `mergeProps(root, child)` follows the React renderer. The child wins attributes, classes read button then child, styles merge, and a listener on both runs the child's first. A plain spread keeps the button's props but replaces, rather than merges, classes and listeners. With `asChild` and no `child` snippet, nothing renders. A disabled as-child button passes `disabled=""`, as React and Vue do, so a `<button>` child that spreads `props` must also set `{disabled}` itself.

Server rendering and hydration are not supported. Importing the package and rendering to a string need no DOM, and the unit and consumer tests cover both, but no test hydrates server markup in a browser, so the package makes no SSR or hydration claim. Use it in the browser only.

## Solid

Run `pnpm renderers generate solid` to refresh the committed sources, `pnpm renderers check solid` to check drift, `pnpm renderers test solid` for the unit tests, and `pnpm renderers verify solid` to build from a clean revision and compare the packed consumers. `pnpm renderers measure solid` reports minified raw and gzip sizes per entry. The unit tests bundle the generated sources with Solid in memory and compare them with the React components, mounted in jsdom and rendered to a string in Node. The consumer compiles its fixtures with `babel-preset-solid`, as a Solid app does.

`Badge`, `Heading` and `Button` are plain TypeScript functions built from `createComponent`, `Dynamic`, `splitProps` and `mergeProps`, so the package ships no JSX and needs no Solid compiler. Props are camelCase (`asChild`), content is `children`, and Heading `level` and `size` take `3` or `"3"`. Props are never destructured, so they stay reactive. Attributes and listeners go to the root element, and a `ref` reaches that root. `@vllnt/ui-solid/badge` exports `Badge` alone.

`<Button asChild>` renders the first element of its children as the button's root, as the React renderer does. The child wins attributes, classes read button then child, styles merge, and a listener on both runs the child's first. Classes the child or the button changes later keep the other's classes. Children with no element render nothing. A disabled as-child button passes `disabled=""`, as React, Vue and Svelte do. This code lives in `packages/ui-solid/src/slot.ts`, which the generator copies as it is.

Server rendering and hydration are not supported. Importing the package and rendering to a string need no DOM, and the unit and consumer tests cover both, but no test hydrates server markup in a browser, so the package makes no SSR or hydration claim, and `Button asChild` renders no element on the server. Use it in the browser only.
