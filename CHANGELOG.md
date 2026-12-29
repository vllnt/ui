# Changelog

All notable changes to `@vllnt/ui` and the public registry site are documented
in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project follows [Semantic Versioning](https://semver.org/spec/v2.0.0.html).
Release automation can regenerate this file from Conventional Commits with
`git-cliff`.

## [Unreleased]

## [0.6.0] - 2026-12-16

`@vllnt/ui` 0.6.0 adds `RadialMenu` and `OrbitalMenu`, `DataRing`, `HoloPanel`,
`IntentScope`, a marketing type scale, a `neutral` `Banner` with a card layout,
status glyphs, and agent building blocks (composable `ApprovalRequest`
controls, custom conversation messages, streamed tool output and the optional
`@vllnt/ui/adapters/ai-sdk` entry). It removes the deprecated `JarvisDock`
alias, strengthens glass muted text and input borders, and fixes badge dot,
status icon and `ThresholdRing` contrast and accessibility. Every change is
listed in the
[package changelog](https://github.com/vllnt/ui/blob/main/packages/ui/CHANGELOG.md).
Upgrading from 0.5.0: see the
[migration guide](https://github.com/vllnt/ui/blob/main/packages/ui/MIGRATION.md).

### Breaking

- **Removed the deprecated `JarvisDock` alias** (#682) - Import `CommandDock`
  and its `CommandDock*` types. The props stay the same. Install from
  `/r/command-dock.json` when using the shadcn registry. See the
  [migration guide](https://github.com/vllnt/ui/blob/main/packages/ui/MIGRATION.md).

### Added

- Total component count: **337** (up from 333).

## [0.5.0] - 2026-12-10

`@vllnt/ui` 0.5.0 builds on the flat monochrome default from 0.4.0 with opt-in
glass tokens and accessibility fallbacks (`data-glass="on"`), spatial
foundations (`data-input` target sizes, depth roles, and hit-area helpers), a
framework adapter (`UIProvider` and `@vllnt/ui/adapters/next`) that removes
`next/*` imports from the root entry, shared site shell upgrades and individual
registry shell parts, `@ui-sdk/core` and `@ui-sdk/react` `0.1.0-beta.23`, and
fixes for both 0.4.0 known limitations (`#820` Pages Router ESM builds and
`#826` modal exit timing). Upgrading from 0.4.0: see the
[migration guide](https://github.com/vllnt/ui/blob/main/packages/ui/MIGRATION.md).

### Breaking

- **`FlowDiagram` styles move to `@vllnt/ui/flow-diagram.css`** (#995) -
  `@vllnt/ui/styles.css` no longer imports the `@xyflow/react` stylesheet, so
  an app that does not render `FlowDiagram` loads 15.9 KB less render-blocking
  CSS on every page (gzip 7.3 KB to 4.8 KB). An app that renders `FlowDiagram`
  adds `import "@vllnt/ui/flow-diagram.css";` once, next to its `styles.css`
  import, or the diagram renders unstyled (see the
  [migration guide](https://github.com/vllnt/ui/blob/main/packages/ui/MIGRATION.md)).
  A registry install is not affected: the copied source imports the styles.

### Changed

- **Shell docs say what the code does** (#770) - the site switcher renders
  `groups` in the order you give and any row can be `current`, not only a
  first row; the default theme is the vllnt theme (`maia` renders the same);
  the shell brand guard also fails on a `vllnt-` prefix and finds new shell
  parts by name. No behaviour change.

### Added

- Total component count: **333** (up from 326).
- **Site content archive** (#915) - `pnpm site:content <dir>` writes everything
  the component site reads at build time (registry JSON, component metadata
  and story ids, docs MDX, web and native source, DESIGN.md, changelogs,
  themes, tokens, export names) with a `manifest.json` (schema version 1,
  package versions, commit, sha256 per file). The publish workflow attaches
  `ui-site-content-<version>.tar.gz` and its `.sha256` to each `v<version>`
  release and to a rolling `canary` prerelease. Contract:
  `docs/site-content.md`.
- **`LauncherDock`** (#875) - a centred floating launcher bar at the bottom of
  the screen ("Search… ⌘K") that calls `onOpen`, so the app opens its own
  palette. See `packages/ui/CHANGELOG.md`.
- **`/components/native`, an indexable native catalog** (#853) - the registry
  site lists the components that have a React Native version at
  `/components/native` and `/fr/components/native`, with its own heading,
  intro, social card and markdown twin. The page is in the sitemap for both
  locales and is its own canonical, with en and fr hreflang. The
  `/components?platform=native` filter shows the same list and now names
  `/components/native` as its canonical; llms.txt links the new URL. The old
  `/native` and `/fr/native` bookmarks 308 straight to the new URL (#904), and
  the catalog's "Native" filter, the footer and the home page link it.
- **Copy-prompt box on component and docs pages** (#725) - the registry site
  shows two prompts to paste into a coding agent: **Explain** summarises the
  page from its markdown twin (the page URL with `Accept: text/markdown`), and
  **In my repo** finds where the component or page applies in the current
  project and sketches the smallest change, read-only (no file edits, no
  installs). The `?platform=native` variants link the native page and name
  `@vllnt/ui-native` instead of the web twin and the shadcn item. Prompts come
  from one template per page type and are translated in every site locale.
- **Setup prompt on the Installation page** (#724) - one prompt to paste into
  the coding agent of a consumer app. The agent installs `@vllnt/ui` with the
  package manager of the lockfile (asking which app in a monorepo, and stopping
  to ask if a supply-chain policy blocks it, never loosening the policy),
  appends a `## @vllnt/ui` note to the app's `AGENTS.md` (asking before it
  changes an existing one) that points every later session at
  `node_modules/@vllnt/ui/docs/llms.txt`, the component pages and subpath
  imports, and copies the packaged `vllnt-ui` skill when it loads skills. The
  text is stored once and translated in every site locale; the page and its
  markdown twin show it, and `/llms.txt` links the twin.
- **A theme cookie shares the theme across apps** (#770) - `themeCookie` on
  `SiteShell`, `SiteFrame` and `SiteThemeProvider` keeps the visitor's theme in
  a cookie that the app names, so apps on one site open in the same theme with
  no flash. The cookie is written when the visitor changes the theme, never on a
  plain visit, and `SiteShellStatic` takes `themeCookie` to read it only.
  Without the prop nothing changes.
- **Install individual site shell parts from the registry** (#770). The skip
  link, footer, theme bar, and both headers now install with the shadcn CLI.
  Pass your site's labels, links, and site groups as props.

### Fixed

- **The Pages Router builds with the root entry and no `transpilePackages`** -
  `next build` of a Pages Router app that imports `@vllnt/ui` no longer fails
  with `ERR_MODULE_NOT_FOUND` for `next/link` or `ERR_UNKNOWN_FILE_EXTENSION`
  for a `.css` file (#820). The Pages Router loads the package through Node ESM,
  which requires explicit `.js` specifiers for `next/*` and cannot load a `.css`
  file from JS. `FlowDiagram`'s `@xyflow/react` stylesheet now ships as
  `@vllnt/ui/flow-diagram.css` instead of an import in the component (see
  `MIGRATION.md`), and #737 subsequently removed `next/*` imports from the root
  entry entirely, isolating `next/link.js`, `next/navigation.js` and
  `next/image.js` to `@vllnt/ui/adapters/next`. Vite and other non-Next builds
  no longer need `next/*` alias stubs. `check:dist-imports` enforces that
  `next/*` imports appear only in `./adapters/next` (with `.js` extensions) and
  fails on any `.css` import left in `dist`.
- **FlowDiagram fills the fullscreen dialog** - the canvas was 0 px high in
  fullscreen, so the dialog showed only its header and the close button. It now
  fills the dialog body under the title, at any window size. The diagram in the
  page keeps its size (#838).
- **FlowDiagram zoom buttons step from the real zoom** - Zoom in and Zoom out
  stepped from a private copy of the zoom, so the first press after load landed
  on 1.2 (zooming out from a fit at 2.0) and Fit view or a wheel zoom were
  ignored. They now move 0.2 from the zoom the canvas has and stop at its
  limits. The `zoom` that `useFlowDiagram()` returns follows the canvas too
  (#839).
- **Registry items install their own small helpers** (#1194). Items copy
  missing focus-ring, hit-area, and label helpers alongside the component.
  Items that need newer framework or theme APIs request `@vllnt/ui@canary`
  until those APIs ship in a stable release.
- Stable registry items preserve the `@vllnt/ui` version already declared in an
  app, including canary (#1217).
- **A registry install builds with pnpm** (#1133) - each `/r/<name>.json` item
  lists every package its file imports in `dependencies`, at the range
  `@vllnt/ui` declares: `command` now brings `@ui-sdk/react@0.1.0-beta.23` and
  `lucide-react`, so `shadcn add` followed by `tsc` and `next build` passes on a
  fresh Next 16 app. `code-block` also adds `@types/react-syntax-highlighter` to
  `devDependencies`. `registry:integrity` fails when a file imports a package
  its item does not list.

## [0.4.0] - 2026-12-03

**Known limitations** - A Next.js Pages Router app that imports the root entry
`@vllnt/ui` fails `next build` with `ERR_MODULE_NOT_FOUND` for `next/link`,
because the dist imports `next/link` with no file extension in an ESM package
(#820). 0.3.0 did the same. Add `transpilePackages: ["@vllnt/ui"]` to
`next.config`. The fix is planned for 0.5.0.

A modal waits for every finite animation inside its panel before it unmounts,
so content with a long one, such as a 20 s progress bar, keeps the closed
panel and its veil mounted (inert, not clickable) until it ends (#826).
Endless animations such as spinners are not affected. The fix is planned for
0.5.0.

### Breaking

- **Built on ui-sdk, not Radix, cmdk and vaul** - the interactive components sit
  on Vercel's ui-sdk (`@ui-sdk/react` and `@ui-sdk/core`, pinned to
  `0.1.0-beta.7`). Exports, props and class names are unchanged, and the
  Radix-facing DOM is kept for apps that style it: `data-state` with the Radix
  values, the `--radix-*` CSS variables (aliased to ui-sdk's) and
  `data-radix-scroll-area-viewport`. What can still break an app: popovers,
  tooltips, hover cards, menus and selects render in place in the browser top
  layer, not in a portal at the end of `<body>` (dialogs, alert dialogs, sheets
  and drawers still render into `<body>`, and so do the popups inside them); a
  modal makes the rest of the page `inert` and `aria-hidden` and locks
  scrolling with `overflow: hidden` on `<html>` (there is no
  `data-scroll-locked` attribute);
  focus enters a popup one animation frame after the press that opens it; and
  `@vllnt/ui` no longer installs any `@radix-ui/*` package, `cmdk` or `vaul`.
  See the [migration guide](https://github.com/vllnt/ui/blob/main/packages/ui/MIGRATION.md).
- **Dates and Calendar** - `Calendar`, `RangeCalendar`, `DatePicker` and
  `DateRangePicker` run on ui-sdk's calendar, not `react-day-picker`. The common
  props keep working, but `CalendarProps` is no longer react-day-picker's props
  (`locale` is a language tag string such as `"fr-FR"` or a date-fns locale
  object, and `components` takes five parts, not every one), days are grid
  cells, and a calendar with a selection opens on the selected month.
- **Resizable** - `ResizablePanelGroup`, `ResizablePanel` and `ResizableHandle`
  run on ui-sdk's resizable, not `react-resizable-panels`. The props stay, and
  `collapsedThreshold`, `groupResizeBehavior`, `disableCursor` and
  `resizeTargetMinimumSize` are accepted and ignored. `resizePreviewMode` and
  `preview`, which `react-resizable-panels` added in 4.13, are not supported:
  panels resize live as you drag.
- **toast** - `toast` and `Toaster` run on ui-sdk's toast, not `sonner`. The
  calls stay the same, and the differences, such as the `{ id, unwrap }` that
  `toast.promise` returns and the `[data-sonner-*]` selectors that no longer
  match, are listed under `toast` in `MIGRATION.md`. ui-sdk announces each toast
  through its own live region, which keeps the text after the toast closes, so
  scope a text query to `[data-slot="toast"]`. A toast that closes within about
  200 ms of showing may still be announced, and `toast.promise` announces its
  loading title and not its result.
- **Carousel** - runs on ui-sdk's carousel, not Embla. `CarouselApi` is a small
  object, `plugins` and other Embla options are ignored, and item spacing uses
  logical classes (`pe-*` and `-me-*` instead of `pl-*` and `-ml-*`).
- **InputOTP** - runs on ui-sdk's one-time-code input, not `input-otp`, as a
  single labelled field. Its parts and props stay the same, except that
  `className` and `style` go to the wrapper, not the input, and handlers see the
  wrapper as `currentTarget`; a `RegExp` `pattern` is tested against each
  character, not the whole code; a keyword or `RegExp` `pattern` lets ui-sdk
  pick the keyboard, where `input-otp` always showed the numeric one; a paste
  drops spaces and hyphens, and a pasted code as long as the field replaces what
  was there; `type`, `min`, `size` and the other input attributes are put on the
  input after the first render; the no-script style aims at ui-sdk's input,
  `[data-slot="otp-input-control"]`; three password-manager badges are looked
  for, not four; `onPaste` and `onKeyDown` run after the input has handled the
  event, so cancel from `onPasteCapture` or `onKeyDownCapture`; `formAction` is
  a URL string; `defaultValue` is typed as a string only (0.3.0 also typed a
  number or a list, which `input-otp` ignored); and `OTPInputContext`, the
  `REGEXP_ONLY_*` constants and the
  `experimental-no-flickering` entry are not exported. See `InputOTP` in
  `MIGRATION.md`.
- **`cn`** - merges only the class groups the library uses. Classes from other
  groups, such as `columns-*`, now stay side by side instead of replacing each
  other.
- **DataTable filter** - is a native `<select>`, styled like the inputs.

### Changed

- **The default theme is flat and monochrome** (#768) - the look of the Maia
  theme is now the default. Light: black ink on white, `--primary` black. Dark:
  pure black page, card, popover and muted, `--secondary`, `--accent` and
  `--border` #262626, `--muted-foreground` #a3a3a3. The
  `--shadow-raised`, `--shadow-overlay` and `--shadow-floating` tokens are
  empty (`0 0 #0000`, which stays valid inside a `box-shadow` list), and every
  Tailwind `shadow-*` step reads them (`sm` and `DEFAULT` raised, `md` and `lg`
  overlay, `xl` and `2xl` floating), so no part draws a shadow. `--radius` is
  0.375rem (`rounded-lg`, `rounded-md` and `rounded-sm` are 6, 4 and 2 px, they
  were 8, 6 and 4 px), `rounded-xl`, `rounded-2xl` and `rounded-3xl` follow
  `--radius-surface` (6 px), and `--radius-control` is 4 px.
  `--font-sans` and `--font-mono` are one JetBrains Mono stack with system mono
  fallbacks (no font file is shipped). Headings weigh 500 and the type scale is
  denser (body 14 px, h1 20 px, display 28 px; display stays 600).
  `data-theme="maia"` is the same as the default. Every story and snapshot
  re-renders; see the [migration guide](https://github.com/vllnt/ui/blob/main/packages/ui/MIGRATION.md).
- **Dark surfaces are pure black** - the flat theme (#768) first shipped grey
  dark surfaces (`--popover` #0a0a0a, `--muted` and `--secondary` #141414,
  `--accent` #181818, `--border` #1e1e1e, `--muted-foreground` #8a8a8a). That
  broke the owner's rule of 16 Nov (#592), and it is restored. In dark,
  `--background`, `--card`, `--popover`, `--muted`, `--sidebar` and `--pill` are
  #000000, `--secondary`, `--accent` and `--border` are #262626, and
  `--muted-foreground` is #a3a3a3 (the #8a8a8a gave 4.38:1 on #262626, under
  AA). Foregrounds, light values, radius, shadows and type stay as #768 set
  them. A skeleton, track or handle drawn with `bg-muted` alone disappears on
  the black page: use `bg-secondary`. The empty blocks of
  `ProgressBar blocks` do.
- **Glass is opt-in** (#768) - `:root` and `.dark` hold the solid values of the
  glass tokens, so a `material="glass"` part draws solid unless it sits in a
  glass scope: `data-glass="on"` on `<html>` or on one surface. `GlassCard`,
  `GlassPanel`, `GlassProgress` and `LiquidGlass` set `data-glass="on"` on their
  own root, so they stay glass. `data-glass="off"` and `material="solid"` still
  win, and the reduced-transparency, more-contrast, forced-colors and
  no-backdrop-filter fallbacks still turn a glass scope solid. Contrast tests
  measure glass inside the scope.
- **Dark card and page are both black** - a `bg-card` or `bg-popover` surface
  needs a `border` to show its edge. Every shipped one has it, and a test fails
  on one that does not.
- **Colour tokens meet WCAG AA** (#538) - the default light theme uses a darker
  `--muted-foreground` (0.525), `--destructive` and `--input` (0.6167); in the
  dark theme `--destructive` is lighter with a dark foreground and `--input` is
  lighter (0.5208), so input borders are easier to see in both. Presets adjust
  `--primary`, `--destructive`, `--input` and `--ring` the same way. Visual
  snapshots change.
- **Theme presets meet the input 3:1 rule on muted** - the 12 runtime presets
  (aura, chatgpt, claude, cyberlime, cyberpunk, dracula, dusk, gemini, matrix,
  nord, synthwave and tron) get a new `--input` lightness in light and dark, by
  0.048 at most, with hue and chroma unchanged. The control border now reaches
  3:1 on background, card, popover and muted. (#620)
- **Components on ui-sdk** - Accordion, AlertDialog, Avatar, Checkbox,
  Collapsible, Command, ContextMenu, Dialog, Drawer, DropdownMenu, Field,
  HoverCard, Label, ListBox, Menubar, Meter, NavigationMenu, Popover,
  ProgressBar, RadioGroup, Rating, ScrollArea, SegmentedControl, Select, Sheet,
  Slider, Switch, Tabs, Toggle, ToggleGroup, Tooltip, and everything built from
  them. `asChild` on Button, Link, Banner, Form and the other non-primitive
  parts uses the kit's own `Slot`. `CompletionDialog` stays in place inside its
  container, built on the kit's own focus, Escape and scroll-lock hooks, since a
  ui-sdk dialog always covers the viewport. `asChild`, `onEscapeKeyDown`,
  `onPointerDownOutside`, `onInteractOutside`, `forceMount` and `delayDuration`
  keep working. `onOpenAutoFocus` and `onCloseAutoFocus` work as in Radix on
  Dialog, AlertDialog, Sheet and Drawer (`onCloseAutoFocus` runs once the content
  has unmounted, and `preventDefault()` leaves focus where it is); popovers and
  menus call them as the popup opens and as it starts to close. Popovers,
  tooltips, hover cards, menus and selects render in place in the top layer, and
  their `*Portal` exports stay and render their children. The dialog family
  renders into `<body>`.
- **Parts carry ui-sdk attributes too** - `data-slot`, `data-open` /
  `data-closed`, `data-checked`, `data-selected`, `data-side`,
  `data-starting-style` and `data-ending-style` appear next to the Radix ones.
- **Fewer dependencies, smaller bundles** - `@vllnt/ui` installs 12 runtime
  packages instead of 45. Calendar, date pickers, resizable panels, toasts,
  one-time-code input, carousel, the disclosure components and the hand-built
  modals now run on ui-sdk; class variants, class joining, QR encoding and the
  schema resolver are small in-house helpers, and the Tailwind preset carries
  its own animation utilities. Heavy parts load on demand: the MDX compiler,
  `react-markdown`, `@xyflow/react`, the toast region and the date pickers'
  calendar. Every `displayName` is set through a pure `named()` call, so
  bundlers drop the parts an app does not import. Minified sizes
  (`scripts/check-size.mjs`): every export 2,318 KB → 1,848 KB (gzip 708 → 575
  KB), `Dialog` 112 → 82 KB, `DataTable` 230 → 125 KB, `MDXContent` 627 → 276
  KB, `FlowDiagram` 224 → 23 KB, `TutorialMDX` 252 → 136 KB, `Button` 23 → 19 KB,
  and importing `DialogHeader` alone 109 → 17 KB. Budgets are tightened to
  match.
- **`Dialog`, `Sheet`, `Drawer`, `AlertDialog`** share one set of part
  builders, and `KeyboardShortcutsHelp`, `TableOfContentsPanel`,
  `FlowFullscreen` and `ShareDialog` render through them instead of their own
  focus and scroll-lock code.
- **Focus on open moves one frame later** - a popup opened by a press moves
  focus into itself on the next animation frame, so tests that check focus right
  after a click wait for it (`waitFor`).
- **Runtime dependencies** - `lucide-react` is `^0.468.0 || ^1.73.0` (0.3.0
  had `^0.468.0`); every icon the package imports exists in both. Icons now
  share a small base, about 3 KB minified once per bundle. An app on 0.468.x
  or 1.73 and up shares its copy with `@vllnt/ui`; an app on another version
  gets a second copy. Pin one version app-wide if your app also imports it.
- **`Separator` renders on the server** - it is a plain element with no
  `"use client"` and no Radix dependency. A decorative separator (the default) is
  `aria-hidden`; `decorative={false}` gives `role="separator"` with
  `aria-orientation`.
- **AspectRatio** - renders two plain `div`s with the same structure and no
  longer needs `"use client"`, so it works in a Server Component.
- **Toolbar** - one tab stop, arrow keys move between items (APG toolbar).
- **`SearchDialog` trigger** - the shortcut hint is the `Kbd` atom, so it shows
  the command key on Mac and `Ctrl` elsewhere, as the shortcut handler accepts
  either.
- **Hover, selected, skeleton and track fills use `secondary`** - 32 component
  files (`Table`, `Tabs` pill, `Toggle`, `Slideshow`, `FilterBar` and others)
  and 23 more (`Skeleton`, the `ProgressBar`, `Meter`, `Tour`, `Checklist`,
  `UsageBreakdown` and other progress, meter and usage tracks, the `Drawer`
  handle, the empty cells of `ActivityHeatmap` and the neutral `GanttChart` bar)
  draw these fills with `bg-secondary`, not `bg-muted`. In the default theme the
  two are the same colour, so nothing moves. Theme presets keep a quiet neutral
  `--secondary` (their `--accent` is a brand color), so text on these fills
  stays readable. `SegmentedControl`, `ViewSwitcher`, `WorkspaceSwitcher` and
  the `PricingTable` period toggle draw their track with `bg-secondary` too,
  because the selected segment is `bg-background` on that track. Chips, code
  spans and panels keep `bg-muted`.
- **Alert destructive** - the title and body use the foreground colour. The
  status colour stays on the border and the glyph. (#607)
- **Badge status chips** use a status dot. (#610)
- **Site header name** - `NavbarSaas` is the one code name for the design
  library's `organism / Site header`. A `floating` style will join it as an
  added prop, and `FloatingNavbar` stays a separate component until then.
  `Display` is the design library's `atom / Heading` with `Level=display`.
- **`HeadingProps`** exported from `@vllnt/ui` now refers to the `Heading`
  primitive (adds optional `level`, `size` and `ref`); the plain heading-element
  alias is available as `TypographyHeadingProps`. (#465)
- **Caption weight** - the core `font.weight.caption` token is 400 (was 500),
  as in the Penpot library. The new Label step weighs 500
  (`--font-weight-label`). (#669)
- **Font tokens on `:root`** - `styles.css` now defines `--font-sans`,
  `--font-display` and `--font-mono` on `:root`. If your app sets variables
  with these names, declare them later in the cascade or on `body` so yours win.
- **Smaller code highlighter** - `CodeBlock` and `StaticCode` use the Prism
  light build with a fixed language set, not the full build that bundles every
  language. `StaticCode` drops from about 682 KB to 121 KB minified, the lazy
  `CodeBlock` chunk from about 681 KB to 115 KB, and an import of every export
  from about 2.67 MB to 2.11 MB. The set is `tsx`, `typescript` (`ts`), `jsx`,
  `javascript` (`js`), `json`, `bash` (`sh`, `shell`, `zsh`), `css`, `markdown`
  (`md`), `diff`, `yaml` (`yml`), `python` (`py`), `markup` (`html`, `xml`) and
  `sql`. Any other language, and `text`, renders as plain text without an
  error.
- **Lighter imports** (#541) - CodeBlock renders its code as plain text first
  and highlights it once the Prism build loads on the client; TutorialMDX loads
  the MDX compiler only for content with JSX, and FlowDiagram loads
  `html-to-image` only when copied. Apps that use neither `toast` nor
  `Toaster` no longer bundle a toast library.
- **Smaller package** - the tarball has 361 files instead of 659: the
  per-component re-export stubs and `dist/test-setup.js` are gone.
  Only the `exports` entry points are public, so imports do not change.
- **Peer dependency ranges now match what the package needs.** `next` is
  `>=15.0.0` (Next 14 peers React 18, which the React 19 build cannot use),
  `tailwindcss` is `^3.4.0` (components use `size-*`, `text-balance` and
  `has-[]`, and the preset and CSS are Tailwind v3 only), and `next-themes` is
  now a required peer because the root entry imports it. `next` stays optional
  in metadata, but the root entry still imports `next/link`, `next/image` and
  `next/navigation`, so non-Next apps must alias them (see the README
  workaround). `react` and `react-dom` stay `>=19.0.0`: SearchBar and Slideshow
  no longer call React 19.2's `useEffectEvent`, so 19.0 and 19.1 work.
- **Accessibility behaviour changes** (#543):
  - Drawer moves focus into its content on open (`autoFocus` now defaults to
    `true`; pass `autoFocus={false}` to leave focus on the trigger, as in
    0.3.0).
  - CompletionDialog traps focus, closes on Escape and returns focus to the
    opener. `modal` (default `true`) makes it modal; `modal={false}` leaves the
    page behind it interactive. Shortcuts work only while focus is inside the
    dialog, an empty string turns one off, and Enter no longer confirms from any
    focused element.
  - Marquee and TickerTape show a 24px pause/play button by default
    (`pauseControl={false}` hides it). It overlays the top-right corner of the
    Marquee and the right edge of the TickerTape, and hides under reduced
    motion, when nothing moves.
  - Pagination renders a `nav` landmark of single links styled as buttons, with
    `aria-current="page"` on the current page (it used to nest a button in each
    link).
  - CodeBlock syntax colours come from the `--vllnt-code-*` CSS variables
    (OKLCH channels) instead of JS theme detection. The defaults reach 4.5:1 on
    the background in light and dark mode for the default theme and every
    preset; override the variables to restyle.
  - CommandSeparator renders an `aria-hidden` divider.
  - Under `prefers-reduced-motion`, components stop their own decorative
    animation and AnimatedText shows its final text at once; loaders marked
    `data-motion="essential"` keep spinning, slower. The stylesheet changes
    motion only on library components, never on your own elements.
  - TabsContent is a tab stop only when the panel holds no focusable element;
    the ScrollArea viewport is a tab stop only while its content scrolls.
  - TreeView supports Home / End, ArrowRight to the first child and ArrowLeft
    to the parent, and keeps the active row in view.
- **Hidden form inputs** - each `SegmentedControl` item holds a hidden native
  radio (`aria-hidden="true"`, 1 px, no label, `tabindex="-1"`) so the control
  takes part in forms. The 0.3.0 `ToggleGroup` it was built on had none.
  `Checkbox`, `Switch` and `RadioGroup` hold one too, now outside a form as
  well (Radix rendered theirs only inside one). A test that checks touch
  targets or counts focusable elements should skip `[aria-hidden="true"]`.
- **AI family consolidated onto the shared template** - the bespoke `/ai` hub is
  gone; `/ai` now permanently redirects to `/families/ai`, which renders through
  the same family template. AI components are recategorized out of the
  `learning` family into `ai`.

### Added

- Total component count: **326** (up from 309).
- **Component family landing pages** - every component family has a standalone,
  SEO-oriented landing at `/families/[category]`, plus a `/families` index. One
  shared template renders a hero with CTAs, per-family SEO sub-groups with
  editorial copy and live component previews, an agent-readable surface
  (`/llms.txt`, `/llms-full.txt`, `/r/<name>.json`), and a FAQ. Each page ships
  `CollectionPage`/`ItemList`, `FAQPage`, and `BreadcrumbList` JSON-LD and is
  listed in the sitemap.
- **Glass tokens** - `blur.glass.default` (20 px), `material.glass.tint-top`,
  `tint-bottom`, `tint-dense-top`, `tint-dense-bottom`, `hairline-edge` and
  `sheen-opacity` (one value per mode), `shadow.glass`, `shadow.glass-floating`,
  `color.glass-muted-foreground` and `color.glass-input`, with CSS variables, a
  `material.solid` value for each, and Penpot sets for solid, reduced
  transparency and increased contrast. Inside a glass scope the dark default
  tint is `#1C1C1CB2` to `#1414149C` (4.51:1 for the foreground). The classes
  `vllnt-glass`, `vllnt-glass-floating`, `vllnt-glass-dense` (denser tint for
  body text, muted text and control borders) and `vllnt-glass-scrim` draw your
  own surfaces; apps that use them load `@vllnt/ui/styles.css`.
- **`material` prop** - every glass component takes `material="glass" | "solid"`
  (default `"glass"`, drawn solid outside a glass scope) and writes
  `data-material`. `Material` and `MaterialProps` are exported types.
- **Automatic solid fallbacks** - glass turns solid under
  `prefers-reduced-transparency`, `prefers-contrast: more`, `forced-colors:
  active`, without `backdrop-filter`, and under `html[data-glass="off"]`. No
  script runs, and the library does not read the battery.
- **Glass checks** - WCAG 2.2 AA contrast tests for text and control borders on
  both tints in every theme, and a backdrop-filter budget test: no
  `backdrop-blur-*`, no blur radius above `blur.glass.lg` (24 px).
- **Product themes stylesheet** - `@vllnt/ui/themes/products.css` ships the
  Maia and PaaS themes as `html[data-theme="maia"]` and
  `html[data-theme="paas"]`, each with a `.dark` block. It is generated from
  `packages/design/tokens.json`. Maia is Ink: no accent, `--primary` black in
  light and white in dark. It restates the default theme, so
  `data-theme="maia"` renders as the default. PaaS keeps the core neutrals with
  its own JetBrains Mono stack and no grain or contact shadow
  (`--opacity-grain` and `--opacity-contact` are 0). Load JetBrains Mono in your
  app; the package does not ship the font.
- **Workbench roles and utilities** - nine new colour roles, in light and dark:
  `--sidebar`, `--pill`, `--pill-border`, `--composer-border`,
  `--status-needs-you`, `--status-unread`, `--status-failed`, `--status-done`
  and `--status-ring`. The Tailwind preset exposes them, with alpha, as
  `sidebar`, `pill`, `pill-border`, `composer` and `status-needs-you`,
  `-unread`, `-failed`, `-done`, `-ring`. `styles.css` adds `.code-pill` and the
  CSS-only text spinners `.ascii`, `.ascii-run`, `.ascii-wait` and `.ascii-load`
  (they keep their first frame under `prefers-reduced-motion`). The roles also
  reach `@vllnt/ui-core` and the Penpot token sets.
- **Status and diff colors** - CSS variables `--success`, `--warning`,
  `--info`, their `-foreground` pairs, `--diff-added` and `--diff-removed` in
  `themes/default.css` and `styles.css`, and matching Tailwind colors
  (`success`, `warning`, `info`, `diff.added`, `diff.removed`) in the preset.
- **Label type step** - `--font-size-label`, `--line-height-label` and
  `--font-weight-label`.
- **Design tokens** - `color.badge-label.*`, `brand.status.*`, `radius.control`
  (4 px, `--radius-control`), `radius.surface` (6 px, `--radius-surface`),
  `size.target.min` (44 px), `size.control-xs` (32 px, and 44 px under a coarse
  pointer), `opacity.grain` and `opacity.contact`. Only the radius, size and
  opacity tokens have CSS variables. (#602)
- **Lock 2 tokens** - `shadow.raised`, `shadow.overlay` and `shadow.floating`
  (`--shadow-raised`, `--shadow-overlay`, `--shadow-floating`, one list per
  mode), `spacing.page-gutter`, `spacing.page-gutter-tablet` and
  `spacing.page-gutter-desktop` (20, 48 and 96 px, as `--spacing-page-gutter*`),
  `size.page-max` (1440 px) and `size.measure-narrow` (480 px) as
  `--size-page-max` and `--size-measure-narrow`, and a `spacing.24` step
  (96 px, no CSS variable). (#614)
- **`size.measure-prose` token** - 720 px (`--size-measure-prose`), for lead
  copy and descriptions.
- **Touch-target utilities** - the Tailwind preset adds `min-h-target`,
  `min-w-target` (`--size-target-min`, 44 px) and `h-control-xs`
  (`--size-control-xs`, 32 px, 44 px under `@media (pointer: coarse)`). They
  switch by pointer, not by screen width.
- **Per-component subpath exports** - `@vllnt/ui/<component>` (for example
  `@vllnt/ui/button`, `@vllnt/ui/toggle-group`) re-exports exactly the names the
  root exports from that component directory, and `@vllnt/ui/utils` exports
  `cn`. A Next.js server component that imports a subpath pulls only that
  directory's `"use client"` modules into the route's client JS, not every
  client component the root reaches, so a server-safe component such as
  `Button` or `Separator` adds none. The subpaths are generated from the barrel
  at build time; the root export is unchanged.
- **Docs in the package** - the tarball now ships `llms.txt`, one Markdown page per
  component in `docs/components/` (import, props, variants) and the `vllnt-ui` agent
  skill in `skills/vllnt-ui/SKILL.md`, so agents read the docs of the installed
  version from `node_modules/@vllnt/ui/`. They are written at pack time; the build
  and the JavaScript bundles do not change.
- **Migration guide** - The [migration guide](https://github.com/vllnt/ui/blob/main/packages/ui/MIGRATION.md) lists the steps from
  0.3.0 (peers, stylesheet, the flat default and opt-in glass, colours,
  renames, accessibility behaviour, removed packages). It ships in the package.
- **Generic site shell** - `SiteShell` and `SiteShellStatic` (theme provider,
  skip link, header, `main#main`, footer and an optional theme control, in one
  order), `SiteHeader` and `SiteHeaderStatic` (the title is the site switcher
  when you pass a `network`, and the link home when you do not), `SiteFooter`,
  `SiteFrame`, `SiteThemeProvider`, `SiteMain`, `SkipLink` and `ThemeBar`, with
  their prop types and `SiteNetwork`, `NetworkSwitcherGroup`,
  `NetworkSwitcherItem`, `SiteFooterColumn`, `SiteFooterLink`, `SiteNavItem` and
  `SiteLocaleLink`. The shell holds no brand, link or copy: `brand` has no
  default, and you pass the links, the network and the footer columns. A guard
  test fails on any brand string in the exported sources. `SiteHeader` takes an
  `actions` slot for the controls of one site, and its `currentHref` ignores a
  query or fragment on a link. The sources use the flat default theme: no glass,
  no blur and no shadow.
- **VllntMark** - the V mark of the vllnt brand, an inline SVG atom in the
  `core` family. `size` is its height in px (20, 24 or 32, default 24), and
  `title` gives it an accessible name: without `title` it is decorative
  (`aria-hidden`), and the link around it carries the name. It draws in
  `currentColor` only, so it follows the theme in light and dark. The site shell
  parts do not import it: an app passes it in, for example through `brand`. Web
  only.
- **Typography foundation primitives** - `Text`, `Heading`, `Display` and
  `Prose` in the `core` family. Font family (`--font-sans` + a new
  `--font-display`), heading/display weight (`--font-weight-heading`,
  `--font-weight-display`), and the type scale (`--font-size-*`) are
  theme-overridable design tokens, so a brand restyles headings and body via
  token overrides alone, with no library edits. `Heading` also takes a `size`
  prop to decouple visual scale from the semantic `level`. (#465)
- **`Text` `family`, `dt`, `dd`, `li` and `measure`** - `family="mono"` sets body
  copy in `--font-mono` (JetBrains Mono by default) with the same scale:
  `size="base"` 16/1.6, `size="lead"` 18/1.7; the default stays
  `family="sans"` (#666). `as` takes `dt`, `dd` and `li`;
  `measure="prose" | "narrow"` caps the width with `size.measure-prose` (720 px)
  or `size.measure-narrow` (480 px).
- **Badge v1.3 props** - `tone`, `size`, `border`, `dot` and `variant="soft"`.
  A status tone colours a dot, not the words. Existing props and defaults
  render as before. (#610)
- **ProgressBar `blocks`** - draws ten blocks and fills one per whole 10% of
  `value / max`; `aria-valuenow` stays exact. (#611)
- **Dialog overlay** - `DialogContent` takes `overlay="scrim"` (default, the
  dimmed veil as before) or `overlay="none"` (no veil; the dialog stays modal).
  (#601)
- **`Button` `variant="unstyled"`** - keeps the button's behaviour (`asChild`,
  `disabled`, ref, every native attribute) and adds no classes of its own: the
  element's class list is only the caller's `className`, and `size` has no
  effect. `buttonVariants({ variant: "unstyled" })` returns only the caller's
  classes, merged with `cn`. The caller styles focus and disabled states. Every
  other variant and size renders the same class string as before.
- **`Button` size `icon-lg`** - a 44 px square icon button (`size-11`).
- **`Separator` `variant`** - `variant="dashed"` draws a dashed 1 px border over a
  transparent fill, in both orientations. The default stays `solid`.
- **`Link` `size`, `foreground` and `skip`** - `size="sm" | "default" | "lg"`
  (`lg` is the bar link: 14 px label, 4 px side padding, height from
  `--size-control-xs`); `variant="foreground"` takes the ink colour with no
  primary; `variant="skip"` is a skip-to-content link, hidden until focused,
  then shown at the top left, 44 px high, above other content.
- **`SegmentedControl` `fit` and `variant`** - `fit` hugs the content (root
  `w-auto`, items `flex-none`); `variant="hairline"` swaps the filled track for a
  transparent one with a 1 px input-colour border (`glass-input` inside glass).
  The defaults stay `filled` and full width.
- **`Kbd` `variant="glass"`** - a chip for a glass surface: 9 % ink wash, 75 % ink
  text, no border. Place it on the dense glass tint.
- **`StatusIndicator` `icon`** - a mark shown in place of the dot. The tone
  colours the icon alone; the pill and label take the neutral variant, so the
  label stays foreground.
- **`warning` tone** - `AlertPulse` (`severity`), `BottomActivityStrip`,
  `HeatOverlay`, `MetricCluster`, `RuntimeOverviewPanel`, `StickyMetric`,
  `ThresholdRing` and `TimelineScrubber` (`tone`) accept `warning`, the name the
  design library uses. (#616)
- **Sidebar `pathname` prop** - names the page the sidebar marks as current.
  It defaults to the router's pathname, so existing usage is unchanged. Pass
  it when the URL the visitor sees differs from the route that renders, such as
  a prerendered locale or variant route, instead of overriding the router's
  pathname context.
- **Sidebar `prefetch` prop** - set it to `false` to stop the sidebar's links
  from prefetching their pages. Left unset, the links keep the router's default
  prefetching, so existing usage is unchanged. A sidebar with dozens of links
  in view otherwise prefetches every one of them on page load.
- **New props, all optional** - `Accordion` `as` (heading level);
  `CommandDialog` `title`; `Slider` `thumbLabels`; `Calendar` `fixedWeeks`,
  `locale`, `weekStartsOn`, `initialFocus` (and the `DateRange` type);
  `Sheet` `material`, `overlay`, `labels`, `closeButton`; `Drawer` `material`
  and `overlay`;
  `Popover`, `HoverCard` and `Tooltip` `onEscapeKeyDown`,
  `onPointerDownOutside`, `onInteractOutside`, `forceMount`; `open` /
  `onOpenChange` next to `isOpen` / `onClose` on `KeyboardShortcutsHelp`,
  `TableOfContentsPanel`, `FlowFullscreen` and `ShareDialog`; `open` /
  `onOpenChange` on the disclosure components (`FAQ`, `ExpandableCards`,
  `TLDRSection`, `Reasoning`, `ThinkingBlock`, `AgentActivity`, `Curriculum`,
  `HistoricalFigureCard`); `defaultValue`, `defaultOpen`, `open`,
  `onOpenChange` and `disabled` on `Combobox`, and the open-state props on
  `MultiSelect`, `ScopeSelector` and `ModelSelector`; a controlled `value` on
  `AnimatedTabs`; `ref`, `orientation` and trigger `disabled` on `Tabs`.
- **Optional accessibility props** (English defaults, nothing required):
  `popoverLabel` on Combobox, MultiSelect, DatePicker, DateRangePicker,
  TimePicker and ColorPicker; `aria-label` / `aria-labelledby` /
  `aria-describedby` / `id` on Combobox; `aria-label` / `aria-labelledby` on
  InlineInput and ScrollArea; NumberInput `incrementLabel` / `decrementLabel`;
  Marquee and TickerTape `pauseControl` + `labels`; TabsContent `tabIndex`;
  GanttChartLabels `region`; CompletionDialog `modal`; Pagination `labels`;
  AIArtifactLabels `content`; ModelSelector `listLabel`; DataTableFilter
  `ariaLabel`; VideoEmbed `playLabel`. (#543)
- **`data-slot`** on the parts of `Card`, `Alert`, `Panel`, `DataList` and
  `Table`, like the ui-sdk parts.
- **ui-sdk helpers, public** - the helpers the components are written with, for
  apps and agents that build their own parts the same way: `Slot`,
  `asChildProps`, `withDataAttributes`, `openState`, `checkedState`,
  `openAutoFocus`, `closeAutoFocus`, `useElementRef`, the dismissal helpers
  (`DismissContext`, `useDismissRoot`, `useRegisterDismissHandlers`,
  `runDismissHandlers`, `callPreventDefault`), `createMenuParts`, the dialog part
  builders (`dialogRoot`, `dialogTrigger`, `dialogClose`, `dialogPortal`,
  `dialogOverlay`, `dialogBox`, `dialogTitle`, `dialogDescription`,
  `useDialogPopup`, `openAliases`), `useControllableState`, `useLazyElementRef`,
  `assignRef`, `reselectProps`, `HIT_AREA_24` and `HIT_AREA_24_RADIO_CHILD`, with
  their types (`AsChildProps`, `NarrowPartProps`, `DataAttributes`,
  `DismissDetails`, `DismissHandlers`, `FocusOutsideEvent`,
  `PointerDownOutsideEvent`, `MenuContentProps`, `MenuLook`).
- **`commandScore`** - cmdk's scoring (MIT, ported from cmdk 1.1.1), so search
  results keep cmdk's ranking. `arrangeCommandList` and `createCommandRanker`
  put a cmdk-style list in that order: each group ranks its own items, groups
  keep their place, the items outside a group come after the groups, and
  disabled items stay in front of the ranked items. `Command` calls
  `arrangeCommandList` with the written order passed in, which it uses to put
  back an item a search left out; `createCommandRanker` takes the order it
  first saw the items in instead. `arrangeCommandList`, `createCommandRanker`,
  `createChangeSignal`, `createCommandItems`, `CommandItems`,
  `CommandItemEntry`, `createMountedContent`, `MountedContent` and
  `useTouchPressRecord` are building blocks for the registry shims of
  `command`, `select` and `navigation-menu`, with no promise of stability.
- **In-house replacements, exported** - `encodeQrMatrix` (QR codes, matches the
  `qrcode` package module for module), `createSchemaResolver` (react-hook-form
  resolver for any Standard Schema, such as Zod 4), `createCarouselApi`,
  `LazyCalendar`, `calendarLayout`, `FlowDiagramContent`.
- **`cx`, `UnstyledButton` and `PlainSeparator`: no `tailwind-merge`** - `cx`
  (root and `@vllnt/ui/utils`) joins class values like `clsx` and keeps every
  class. `UnstyledButton` (`@vllnt/ui/button`) is a native `<button>` with no
  classes of its own and `type="button"` by default. `PlainSeparator`
  (`@vllnt/ui/separator`) renders the same markup as `Separator`, but a
  conflicting `className` adds to the default classes instead of replacing
  them. None of the three imports `tailwind-merge`, so a bundle that uses only
  them carries none of its code. `cn`, `Button` and `Separator` stay the same.
- **`UnstyledToggleGroup` and `UnstyledToggleGroupItem`** - `ToggleGroup`
  without styles, from `@vllnt/ui/toggle-group`: the same behaviour (one tab
  stop, arrow keys, Home and End, radio items when `type="single"`, pressed
  buttons otherwise) and no classes of their own; `className` reaches the element
  as given. Neither imports `tailwind-merge` nor the variant helpers, and
  `ToggleGroup` is now the styled layer over them. Import them from a
  `"use client"` module; a server-component import of the subpath also brings
  `ToggleGroup`. `ToggleGroup` stays the same.
- **`keyByOccurrence`** - keys items that have no id and may repeat: the key is
  the identity text plus the number of identical items before it, so an equal
  item keeps its key when others change around it.
- **New hooks** - `useFocusContainment` (trap Tab inside a custom modal and
  restore focus on close) and `useEventCallback` (stable callback that always
  calls the latest closure). Registry items import them from `@vllnt/ui`.
- **Motion and pointer hooks** - `usePrefersReducedMotion` (whether the user
  asks for reduced motion: `false` on the server, the real value on the first
  client render, and it follows the setting as it changes), `useMagnetic`
  (pointer handlers that pull an element toward the pointer, as `Magnetic` and
  `MagneticButton` do) and `usePointerTransform` (a pointer-driven `transform`
  written once per animation frame, with no re-render, as `Magnetic`,
  `MagneticButton` and `TiltCard` do). The components that follow the reduced
  motion setting now read it on their first client render instead of after an
  effect. Registry items import the hooks from `@vllnt/ui`.
- **Focus, viewport and small helpers** - `containTab` (the Tab wrap that
  `useFocusContainment` uses, for a drawer or panel that handles its own focus
  on open and close; an optional third argument names the element, such as a
  scroll container, that Shift+Tab leaves for the last focusable element),
  `useViewportBelow` (whether `window.innerWidth` is below a width, `false` on
  the server and the first client render), `clamp`, `projectEquirectangular`
  (a `[longitude, latitude]` on a flat map of a given width and height),
  `formatEraYear` (`44 BCE`, `1969 CE`) and `yearToPercent` (a year on a
  timeline, 0 to 100). `Sidebar`, `NavbarSaas`, `SocialFab`, the timelines, the
  maps and the gauges build on them. They are building blocks for the kit's own
  components and registry items, which import them from `@vllnt/ui`, with no
  promise of stability.
- **New exports** - `moveRovingFocus` (+ `RovingFocusOptions`,
  `RovingOrientation`), `useReturnFocus` (+ `ReturnFocusHandlers`),
  `CHECKLIST_PROGRESS_EVENT`, `parseChecklistStorageValue`, `MarqueeLabels`,
  `TickerTapeLabels`, `PaginationLabels`. Registry items now import these from
  `@vllnt/ui`, so installing them needs a `@vllnt/ui` release that contains them
  (the registry pins `^0.3.0`, which does not). `registry:integrity` now fails
  when a registry item imports a name that `@vllnt/ui` does not export. (#543)
- **`copyText` helper** - `copyText(value): Promise<boolean>` is exported from
  `@vllnt/ui`. It writes through the Clipboard API, falls back to a temporary
  textarea and `document.execCommand("copy")` when that API is missing or
  rejects, and resolves to `false` when neither path works. (#576)
- **Props types exported from the barrel** - `BreadcrumbProps`,
  `CommandDialogProps`, `SheetContentProps`, `CarouselProps`, `CodeBlockProps`,
  `MDXContentProps`, `SidebarProps`, `TableOfContentsProps`,
  `CategoryFilterProps`, `SearchBarProps`, `ShareSectionProps`,
  `SearchDialogProps`, `LangProviderProps`, `ThemeToggleProps`,
  `ProfileSectionProps`, `TLDRSectionProps`, `AreaChartProps`, `BarChartProps`,
  `LineChartProps` and `ThemePresetProviderProps`.
- **`@vllnt/ui/package.json` export** - tools can read the package manifest
  (for example its version) without `ERR_PACKAGE_PATH_NOT_EXPORTED`. (#665)
- **Accessibility gate** - every Storybook story is checked with axe-core
  (WCAG 2.0, 2.1 and 2.2, levels A and AA) in the light and dark theme, on glass
  and on solid surfaces, under `prefers-reduced-motion: reduce` (no endless
  decorative animation unless marked `data-motion="essential"`), and for a
  visible focus indicator on each of the first tab stops. Any violation fails the
  run, and CI runs it on every pull request. A story can turn a rule off only
  through `parameters.a11y.config.rules` with a written `reason`. (#543)
- **Lint rule A12** (`vllnt/a12-no-status-text-colour`) - flags a status colour
  used as text colour in component code. 56 existing files are allowlisted and
  burn down in #604. (#607)
- **Popper helpers** - `usePopper`, `splitPopperProps`, the `PopperProps`,
  `PopperAnchorTarget` and `PopperMeasurable` types, `PointerContext` and
  `guardAnimations` are exported from `@vllnt/ui`. The overlay parts that place
  their popup with the restored popper props use them, so registry copies of
  those parts resolve them from the package.
- **Cross-platform foundation** - added the framework-free `@vllnt/ui-core` token/contract package, an experimental source-only `@vllnt/ui-native` renderer with 171 foundation, form, data, content, AI, learning, motion, utility, control, overlay, and navigation modules, plus a private Expo catalog for Android/iOS Metro validation. The URL-driven registry UI, unified platform-aware catalog and installation page, component pages, search, llms surfaces, JSON-LD, native manifest, and MCP expose truthful Web/Native availability. No supported native npm release exists yet (a manually bootstrapped name-reservation pre-release has no provenance); existing `@vllnt/ui` exports and stable publishing remain unchanged. (#479)

### Removed

- **Third-party packages replaced** - `react-day-picker`,
  `react-resizable-panels`, `sonner`, `input-otp`, `embla-carousel-react`,
  `@hookform/resolvers`, `class-variance-authority` and `clsx` are no longer
  dependencies; `qrcode` and `zod` are dev dependencies only (tests). If your
  app imports any of them directly, add it to your own `package.json`.
- **Radix, cmdk and vaul** - the 23 `@radix-ui/react-*` packages 0.3.0 depended
  on (alert-dialog, aspect-ratio, avatar, checkbox, collapsible, context-menu,
  dialog, dropdown-menu, hover-card, label, menubar, navigation-menu, popover,
  radio-group, scroll-area, select, separator, slider, slot, switch, toggle,
  toggle-group and tooltip), `cmdk` and `vaul` are no longer dependencies.
  `AspectRatio` does the same with an inline `padding-bottom` box.

### Deprecated

- **`JarvisDock` and the `jarvis-dock` registry item** - renamed to
  `CommandDock` / `command-dock`; props and behavior are the same. The aliases
  (`JarvisDock`, `JarvisDockAction`, `JarvisDockLabels`, `JarvisDockProps`,
  `JarvisDockTone`, and `/r/jarvis-dock.json`) stay for one release and are
  removed in the release after next. The `data-jarvis-*` attributes are now
  `data-command-*` (no alias) and the default region label is "Command dock".
  To migrate, import `CommandDock` instead of `JarvisDock`, rename
  `data-jarvis-*` selectors to `data-command-*`, and install with
  `pnpm dlx shadcn@latest add https://ui.vllnt.com/r/command-dock.json`. The
  page is `/components/command-dock`; `/components/jarvis-dock` redirects there
  (308). (#682)
- **`warn` tone** - `tone="warn"` and `severity="warn"` on the eight components
  that accept `warning` are deprecated; pass `warning`. `warn` still works and renders the same
  colour. Removing it would break consumers, so that waits for a breaking
  release. `HeatOverlay` and `AlertPulse` now default to `warning`. A `data-*`
  tone attribute echoes the value you pass.

### Fixed

- **Overlay exit animations play again** - dialogs, alert dialogs, sheets,
  popovers, dropdown, context and menubar menus, navigation menus, hover cards,
  tooltips, selects, the shortcuts help and the contents panel fade, zoom or slide out when they close,
  as in 0.3.0, and not leave the page a few milliseconds after Escape. ui-sdk
  starts an exit by writing `data-closed` a frame before React renders
  `data-state="closed"`, so the `data-[state=closed]` exit classes found no
  animation to wait for. They are now `data-[closed]:` classes, plain Tailwind
  that needs no preset, so they also work in a registry install and in any app
  with `tailwindcss-animate`. To change one of these exits, override it with a
  `data-[closed]:` class: a `data-[state=closed]:` class matches only once React
  has rendered the state. The exit duration of a sheet and of the contents panel
  is the exception: override it with the same variant the component uses,
  `[&[data-closed]:not([data-open])]:duration-*`.
- **Breadcrumb crumbs before the current page keep their width** - under a long
  current title, an earlier crumb no longer shrinks to its minimum width and
  spills its text out of its box. Only the current crumb shrinks and truncates,
  and the trail still stays inside its container.
- **A closed tooltip is out of the page** - `TooltipContent` is not in the page
  until the tooltip opens, and leaves it when its exit animation ends (at once
  when nothing animates), as with Radix in 0.3.0. `forceMount` keeps it there,
  hidden. ui-sdk kept it in the page, which put a `div` inside the `<p>` around
  a `CopyButton` (React error #418 on hydration), showed "Copied!" twice, and
  made text and role queries match a tooltip nobody sees.

- **Slider ARIA values** - the thumb's range input carries `aria-valuenow`,
  `aria-valuemin` and `aria-valuemax` again, for one value and for a range, in
  a controlled or an uncontrolled slider, and they follow the keyboard. Each
  thumb of a range reports the slider's own `min` and `max`, as in 0.3.0.
  `aria-valuetext` is unchanged.
- **Enter in a form** - Enter on a `Checkbox`, a `RadioGroupItem` or a `Switch`
  no longer submits the form. `Checkbox` and `RadioGroupItem` ignore it, and
  `Switch` flips, as in 0.3.0. An `onKeyDown` you pass hears the key first and
  can stop it.
- **AgentActivity skipped steps** - the text of a skipped step uses
  `text-muted-foreground` and not its 80% tint, which measured 3.55:1 on the
  light background and 4.14:1 on the dark one. It is 4.5:1 or more on both.
- **A modal hides the page from assistive technology again** - while a Dialog,
  AlertDialog, Sheet or Drawer is open, the page around it gets
  `aria-hidden="true"` next to `inert`, as in 0.3.0 with Radix. Live regions,
  popups that open from inside the panel and anything the page already hid
  stay as they are. A modal that opens above another hides the one below, and
  its veil, until the upper one closes, as Radix hid a dialog under a sheet. The
  attribute goes when the modal closes or unmounts.
  Role queries (Playwright `getByRole`, Testing Library) no longer match the
  page behind a modal, which is the behaviour tests written for 0.3.0 expect.
- **`onCloseAutoFocus` and `onOpenAutoFocus` on the dialog family** -
  `onCloseAutoFocus` runs once the content has unmounted, with the content as
  the event target, as in Radix. `preventDefault()` leaves focus where it is
  (before, focus still went to the trigger); without it focus goes to the
  trigger after the exit. A `finalFocus` you pass moves focus as the dialog
  starts to close, the handler still runs, and focus does not move a second
  time. With no handler nothing changes. On AlertDialog the
  `onOpenAutoFocus` event target is the content, not the cancel button.
- **A closing modal no longer swallows the next click** - the page is
  interactive as soon as a Dialog, AlertDialog, Sheet, Drawer or CommandDialog
  starts closing, not when its exit ends. A click made during the exit used to
  do nothing.
- **Peer ranges checked against consumer builds** - a packed 0.4.0 was built in
  consumer apps against the wider 0.3.0 ranges, and none of them held, so the
  ranges stay as they are. `next` stays `>=15.0.0` (on Next 14.2 the app router
  fails to prerender `Dialog` and `Carousel`, and the pages router cannot build
  the root entry). `tailwindcss` stays `^3.4.0` (3.0 to 3.3 build but lack
  `size-*`, `has-[]` and `text-balance`). `next-themes` stays required (five
  components import it, and a build without it fails). The migration guide
  lists the evidence, and a test keeps `package.json` equal to its table.
- **Carousel restored** - the Embla API of 0.3.0 works again on ui-sdk's
  carousel. `opts` takes `active`, `breakpoints`, `inViewThreshold`,
  `watchFocus`, `watchResize` and `watchSlides` as well as the options it took
  before, and a change of `opts` runs `reInit`. `CarouselApi` has
  `scrollProgress`, `previousScrollSnap`, `rootNode`, `containerNode`,
  `slideNodes`, `slidesInView`, `slidesNotInView`, `emit`, `reInit` and
  `destroy`, and `on` and `off` take all 13 events. `plugins` takes Embla's
  plugin shape, with `init` before `setApi`. `setApi` also runs for a carousel
  with no slides yet, and a vertical carousel pages with ArrowLeft and
  ArrowRight again. `internalEngine` (so the official Embla plugins) and the
  `jump` flag cannot work on ui-sdk, and `containScroll`, `direction`,
  `dragThreshold` and `duration` change nothing. See `Carousel` in the
  [migration guide](https://github.com/vllnt/ui/blob/main/packages/ui/MIGRATION.md).
- **Carousel restore follow-ups** - `init` runs on the task after `setApi`, as
  in Embla, so a listener added in `setApi` or in an effect that waits for the
  api hears it, a late one once on a microtask (a plugin's `init` still runs
  before `setApi`). `reInit` runs the
  event once, after the slides are laid out again, not up to three times. A
  change of `opts` after a `reInit` applies, where the `reInit` options used to
  win for good, and `breakpoints` merge query by query, in `reInit` and in a
  plugin's `mergeOptions`. A vertical carousel leaves ArrowLeft and ArrowRight
  alone with Alt, Ctrl, Meta or Shift, or when another handler took the key,
  and `slidesInView()` empties when the last slide goes.
- **Calendar matchers, modifiers and selection** - `Calendar` takes `disabled` and
  `hidden` in every `react-day-picker` form (`true`, a date, a list,
  `{ from, to }`, `{ before }`, `{ after }`, `{ dayOfWeek }`, a function, or an
  array of these), and an unknown shape no longer throws. `modifiers`, `modifiersClassNames` and
  `modifiersStyles`, `startMonth`/`endMonth`, `fromMonth`/`toMonth`,
  `fromYear`/`toYear` and `onSelect(selected, triggerDate, modifiers, event)`
  work as in 0.3.0, and the modifiers are the pressed day's before the press. A
  `locale` date-fns object is accepted, and `DateRange` has
  `react-day-picker`'s shape again (`to` may be `undefined`). A press follows
  `react-day-picker` 9's selection rules again: `required`, `min` and `max`
  (a multiple selection at `max` starts over with the pressed day, and an
  emptied one is `[]`; a range that breaks `min` or `max`, or holds a disabled
  day when `excludeDisabled` is set, starts over from the pressed day), the
  first press of a range reports both ends (only the start when `min` asks for
  nights), a press on a complete range moves its start when the day is before
  the start and its end when the day is after it (`resetOnSelect` starts a new
  range instead), an open range marks no start or end, `onSelect` never hears
  `undefined` when `required` is set, and `modifiers.today` follows `timeZone`.
  A `Calendar` without `onSelect` keeps its own selection. Escape no longer
  clears a range, as it did not in 0.3.0. The helpers the installed `calendar` file
  imports (`calendarRules`, `calendarDisplay`, `CalendarMonths`,
  `useCalendarSelection`, `localeTag`) are exported from `@vllnt/ui`.
- **Calendar captions, week numbers and navigation** - `Calendar` takes
  `captionLayout` (`"dropdown"`, `"dropdown-months"`, `"dropdown-years"`) with
  `reverseYears`, `showWeekNumber` with `ISOWeek` and `firstWeekContainsDate`,
  `hideWeekdays`, `footer`, `hideNavigation`, `disableNavigation`, `navLayout`,
  `pagedNavigation`, `reverseMonths`, `onNextClick` and `onPrevClick` again, as
  in 0.3.0. A week number below 10 shows with a leading zero, as in
  `react-day-picker`. The arrow keys with Shift move by a month or a year, and
  the keys step over disabled and hidden days. `onWeekNumberClick` is new: it
  reports the week number and its days when a week number is pressed.
- **Calendar classNames, styles, labels, formatters and components** -
  `Calendar` takes `classNames` (one key per part and state), `styles`,
  `labels`, `formatters`, `components` (`Chevron`, `Day`, `DayButton`, `Footer`
  and `WeekNumber`) and the `onDay*` handlers again, as in 0.3.0, and so do
  `DatePicker`'s `calendarProps`. `onDayClick` skips a disabled day, and alone
  makes the days interactive. `animate`, `broadcastCalendar`, `dateLib`,
  `noonSafe`, `numerals`, `useAdditionalDayOfYearTokens` and
  `useAdditionalWeekYearTokens` are accepted and do nothing. See
  [MIGRATION.md](https://github.com/vllnt/ui/blob/main/packages/ui/MIGRATION.md).
- **Accessibility** - `AlertDialog` focuses Cancel first even when Action
  comes first; `CompletionDialog`'s one-key shortcuts ignore typing in fields
  and modified keys; `Combobox` announces its label and chosen value and marks
  the chosen option; `Accordion` triggers sit in headings; animations and
  transitions respect `prefers-reduced-motion`; `Switch`, `Slider`, `Toggle`,
  `ToggleGroup` and `SegmentedControl` stay visible in forced-colors mode;
  `SearchDialog` scope tabs use arrow keys and a named tab panel; menu glyphs
  are hidden from screen readers; `Sheet` no longer opens with focus on Close;
  range `Slider` thumbs are named Minimum and Maximum; `Checkbox`, `Radio`,
  `Switch`, `Slider` thumbs and `Rating` stars get 24 px hit areas without
  moving; `HoverCard` content describes its trigger while open; `FAQ` answers
  are no longer clipped at 24 rem and closed answers leave the tab order.
- **Accordion accessibility** - each trigger now has `aria-controls` pointing
  at its panel, and each panel is a `region` labelled by its trigger. Closed
  panels are `inert`, so screen readers no longer read closed answers and Tab
  skips links inside them. The open and close animation is unchanged.
- **Toast and Toaster restored** - the sonner features 0.3.0 had work again,
  without sonner: `toast.getHistory()` and `getToasts()`, a `position` per
  toast, `invert`, `unstyled`, per-toast `richColors`, `actionButtonStyle` and
  `cancelButtonStyle`, React nodes as `action` and `cancel`, and `Toaster`
  `gap`, `hotkey`, `mobileOffset`, an offset per edge, `dir`, `swipeDirections`,
  `loadingIcon`, `icons.close` and `pauseWhenPageIsHidden` (off by default, as in
  0.3.0). `toast.promise` shows an error for a resolved `Response` that is not
  `ok`, shows a resolved React element as the toast, and waits for `loading`.
  `onDismiss` and `onAutoClose` get the whole toast, and neither `toast.dismiss()`
  nor the `cancel` button calls `onDismiss`. A swipe of 20px dismisses, the
  default offset is 32px, and a `toast.promise` `description` function runs on
  failure too. What still differs from sonner is listed in `MIGRATION.md`.
- **Form controls take their 0.3.0 props again** - `Label` (so `FormLabel` and
  `FieldLabel`) and `RadioGroup` accept `asChild` and render their single child
  as the element. `Switch` and `Checkbox` take a numeric or list `value` (posted
  as text), and `Switch`, `Checkbox` and each `RadioGroupItem` write it on their
  button, as Radix did. The parts accept `defaultValue`, `onChange` and
  `onSelect` again. Inside a form, a change the user makes in a `RadioGroup`,
  `Switch` or `Checkbox` bubbles from its form input, so `<form onChange>` and
  react-hook-form's `register()` on a `RadioGroup` hear it, and a parent's
  `onClick` hears one click per change, not two (a radio that is already
  checked changes nothing, so it sends none; stop it with `onClick` on the
  control, as with Radix). A disabled
  `RadioGroup` sets `disabled` on every item, so the disabled styles dim them,
  and an item with `required` makes its group required. `Slider` `ref` may be
  typed for the `span` Radix rendered, and its `onValueCommit` fires on every
  key step again. `Slider` `preserveThumbOrder` and `RadioGroupItem` `checked`
  are accepted and ignored (see the migration guide).
- **asChild and range Slider: new in 0.4.0** - `asChild` on `Switch`,
  `Checkbox`, `RadioGroupItem`, `Slider` and `ScrollBar` (0.3.0 rendered the
  part's own children in place of your element, so it never worked); the
  control's own thumb, check mark, dot or scroll thumb goes inside your element
  when it has no children of its own. A range
  `Slider` has one thumb per value and posts one input per thumb, named
  `name[]` (0.3.0 drew one thumb); a disabled range `Slider` posts nothing
  (0.3.0 posted its values).
- **New exports** - `asChildRoot`, `elementValueText`, `useChangeRelay`,
  `withButtonAttributes` and the types `ElementValue` and `OmittedElementProps`:
  the helpers the restored parts share, for apps that build their own `asChild`
  or form-control parts.
- **Primitives take their 0.3.0 props again** - `ScrollArea`, `Separator`,
  `AspectRatio`, `Avatar`, `AvatarImage`, `AvatarFallback`, `ToggleGroup`,
  `SegmentedControl` and `NavigationMenu` accept `asChild` and render their
  single child as the element, the child's own children staying the content
  (`Separator` passed `asChild` on to a `div` before). `Toggle` and
  `ToggleGroupItem` write `type` (so `type="submit"` submits again) and `value`
  to the button, and these parts accept `defaultValue`, `onChange` and
  `onSelect` again. `SegmentedControl` `rovingFocus` is accepted and ignored,
  since the arrow keys always rove (see the migration guide).
- **Toast colours** - toasts take the popover background, border and text
  colours, and a toast's description follows the page's mode, like the popover
  background it sits on, so a `theme` that differs from the page no longer puts
  light-mode grey on a dark toast (2:1). The light `richColors` text colours are
  a little darker, so each reaches 4.5:1 on its background (sonner's reached 3.1
  to 4.4).
- **Resizable restored** - the props of `react-resizable-panels` work again,
  without it: a number is pixels (`defaultSize={240}`) and a string without a
  unit is a percentage, with `em`, `vh` and `vw` too (`em` is the panel's own
  font size); `defaultLayout` is an object keyed by panel id, and so are what
  `onLayoutChange` and `onLayoutChanged` get, which also run once when the
  group first lays out and again when a panel comes or goes; `groupRef`,
  `panelRef`, `elementRef`, panel `onResize` (it follows the panel's length, so
  a window resize reports, and `inPixels` is the whole `offsetWidth`) and panel
  `disabled` work; arrow keys move 5%, and so does Shift with an arrow unless
  you set `largeStep`, while a key with Ctrl, Alt or Meta does nothing; F6
  cycles the separators, and a double click on a handle resets the panel to its
  `defaultSize` and counts as a user interaction (4.24.2 does the same), unless
  `disableDoubleClick`; handles carry `data-separator`. `em` reads as `rem` and
  `vh` and `vw` as 0px in the server HTML and the hydration render, and `rem`
  is the root font size, where 4.6.2 used `body`. A number was a
  percentage in the 0.4.0 canaries, so write `"30%"` there. `disableDoubleClick`
  (4.9.0), `collapsedThreshold` (4.13.0), `groupResizeBehavior` (4.7.0) and the
  second argument of `onLayoutChanged` (4.12.0, and `requestedLayout` in
  4.14.1) come from `react-resizable-panels` 4 versions after 0.3.0's 4.6.2.
- **Tailwind preset** - `@vllnt/ui/tailwind-preset` imported `tailwindcss-animate`,
  so with 0.3.0 it failed to load unless the app installed that plugin. The
  animation utilities are now built in, and no extra package is needed.
- **Setup docs** - the Tailwind config in both READMEs, the installation page
  and the agent skill now lists `./node_modules/@vllnt/ui/dist/**/*.js` in
  `content`. Tailwind 3 ignores a preset's `content` once the app sets its own,
  so the documented config generated no component styles. The agent skill's
  peer ranges and colour format (OKLCH) are corrected too.
- **`NativeSelect` text rendering** - the chevron sits over the select in a
  grid cell instead of an absolutely positioned wrapper. In Chrome, that
  wrapper joined a focused text field's caret layer, and the text after it
  (for example a whole `DataTable` while its search field had focus) lost
  subpixel antialiasing. It looks the same otherwise.
- **`Kbd` `shortcut`** - each key cap has an explicit React key, so a
  multi-key shortcut no longer logs the "unique key prop" warning in
  development.
- **`InlineInput` focus on mount** - it still takes focus when a click or key
  press opens the editor, but no longer when it mounts with no user gesture
  (a preview, or a page that renders it on load). Browsers block that focus in
  embedded frames and log a `focus-without-user-activation` policy violation.
- **Tailwind preset from CommonJS** - `@vllnt/ui/tailwind-preset` has a
  `require` condition now (`dist/tailwind-preset.cjs`, types in `.d.cts`).
  `require("@vllnt/ui/tailwind-preset")` in a `tailwind.config.js` or `.cjs`
  failed with `ERR_PACKAGE_PATH_NOT_EXPORTED`. The ESM entry is unchanged.
- **`HeatOverlay` `points` type** - `points` was typed `HeatPoint[] & string`
  (the SVG `points` attribute leaked into the props), so no call type-checked.
  It is `HeatPoint[]` now. Rendering is unchanged.
- **StepByStep** - `null`, `false` and text children no longer crash the list
  or render an empty step; numbering and the completed count skip them.
- **Reasoning** - `onOpenChange` fires once per toggle under React StrictMode.
- **DocumentSiblingNav** - a label passed as `undefined` keeps its default.
- **List keys** - lists that key items by label (OrderSummary, StatusBoard,
  FilterBar, PieChart and others) no longer warn or drop rows when two items
  share a label.
- **Duplicate React keys** - Terminal, FileUpload, AvatarGroup, Breadcrumb and
  about 20 other list renderers no longer key rows by content or label alone,
  so repeated or blank entries stop triggering duplicate-key errors. FileUpload
  adds an identical file (same name, size and lastModified) once, so removal
  removes one entry, and a selection that adds nothing new does not call
  `onFilesChange`.
- **Accessible names** - a `Curriculum` lesson link and a `TutorialComplete`
  related link put a space between their parts, so screen readers announce
  "Available HTML Basics" and "Tutorial Next Tutorial" instead of running the
  words together.
- **Visible label in the accessible name (WCAG 2.5.3)** - `RunTimeline` phase
  bars, the `CommentPin` trigger and `DocumentSiblingNav` links take their name
  from their content instead of an `aria-label` that left out the visible text.
  Names read as before ("Complete 0 → 600: load", "Comment, 3 unread",
  "Older: Foo post"); a passive `RunTimeline` bar is plain text, not
  `role="img"`. `StepNavigation` buttons drop their fixed English
  `aria-label` ("Previous step", "Next step") and take their name from
  `previousLabel` / `nextLabel`, so a translated label is also the spoken name.
  `Calendar` (and `RangeCalendar`, `DateRangePicker`) day names start with the
  visible day number ("12, Thursday, November 12th, 2026"); a `labels` prop
  still overrides them. axe-core 4.14 checks this rule.
- **Command input focus** - `CommandInput` draws its bottom border in the ring
  colour while the field has focus, so keyboard users see where focus is
  (WCAG 2.4.7). The input itself keeps no outline, as before.
- **Tap targets** - the NavbarSaas links, the Breadcrumb crumbs, the
  TableOfContents buttons and the Sidebar family heading link are at least
  24 px tall (WCAG 2.5.8); they were 20 px.
- **Close button target size** - the close buttons of `DialogContent`,
  `SheetContent` and `CompletionDialog` were 16 px. They are at least 24 x 24 px
  around the same 16 px icon (WCAG 2.5.8). (#576)
- **Copy without the Clipboard API** - `useCopyToClipboard` (so `CopyButton`,
  `CodeBlock`, `Terminal` and the other copy controls) and
  `AIArtifactCopyButton` fall back to a temporary textarea and
  `document.execCommand("copy")` when `navigator.clipboard` is missing (plain
  http, such as a Tailnet IP) or `writeText` rejects. The fallback works inside
  modal dialogs, alert dialogs, native `dialog` elements and modal menus, keeps
  the text the user had selected on the page, and returns focus only when it
  came from the keyboard. `copied` stays `false` when both paths fail.
  `FlowDiagram` copies a PNG, so it has no text fallback and keeps reporting
  "Copy failed". (#576)
- **Select, SegmentedControl, FloatingToolbar and ProgressBar** - `Select`
  shows `aria-invalid` with a destructive border. The `Select` menu animation,
  the `SegmentedControl` selection transition, the `FloatingToolbar` colour
  transition and the `ProgressBar` transitions stop under
  `prefers-reduced-motion`. `FloatingToolbar` is one tab stop, and the arrow,
  Home and End keys move between its actions and skip disabled ones. (#611)
- **`"use client"` directives** - Toolbar, Stepper, AIChatInput, ObjectCard,
  OverviewBoard and ZoomHUD use event handlers or browser globals and now carry
  the directive. `check:use-client` also flags handler props and browser globals.
- **Focus in custom dialogs** - KeyboardShortcutsHelp, TableOfContentsPanel,
  the FlowDiagram fullscreen view and the Slideshow contents panel keep Tab and
  Shift+Tab inside the dialog and return focus to the opener on close.
- **DataTable** sortable headers expose `aria-sort`.
- **Contrast** - Rating stars and the green success icons in Checklist,
  Curriculum and LearningObjectives reach 3:1 against the background in light
  and dark themes.
- **Decorative inline `<svg>` icons** are hidden from assistive technology.
- Preserve nested scrolling, reduced-motion behavior and sidebar keyboard focus in the affected Web components.
- Forward explicit tab accessibility relationships and label/keyboard handlers without changing default tab navigation.
- Emit JSON-LD graph documents and localized Native discovery metadata without advertising unpublished npm packages.
- Accessible names, ARIA structure, APG keyboard patterns (tabs, radio groups,
  listbox, tree, dialogs and focus return), reduced motion and hard-coded
  palette contrast across the Web components flagged by the #535 audit. (#543)
- **Third-party notices** - the `@vllnt/ui` tarball ships
  `THIRD_PARTY_NOTICES.md` with the licence texts for the code ported from
  cmdk, tailwindcss-animate, tailwind-merge and class-variance-authority.
- **Menus keep their 0.3.0 props** - `DropdownMenu`, `ContextMenu` and `Menubar`
  checkbox and radio items call `onSelect` again, with an event dispatched on the
  item (`event.preventDefault()` keeps the menu open), and take `asChild`, as
  does the `Menubar` root. Picking the radio item that already holds the value
  reports it to `onValueChange` again, and item indicators carry `data-state`
  again. Arrow keys, Home, End and typeahead skip disabled items. The HTML props
  Radix inherited from each element (`onChange`, `defaultValue`,
  `defaultChecked`, `onSelect` on sub triggers and radio groups, `value` on
  triggers) type-check and reach the element again, and the `ContextMenuTrigger`
  `ref` is a `HTMLSpanElement` again.
  `dir` on `DropdownMenu`, `ContextMenu` and `Menubar` is read again: it sets the
  direction of every popup (and of the bar), so a submenu opens on the left and
  ArrowLeft opens it in `"rtl"`.
- **Command keeps its cmdk props** - `CommandEmpty` takes `className`;
  `CommandInput`, `CommandList`, `CommandGroup`, `CommandEmpty` and
  `CommandSeparator` take `asChild`; `CommandGroup` takes `value` and
  `forceMount`; `CommandItem` takes `forceMount`; `Command` takes `vimBindings`
  and `disablePointerSelection`. The HTML props cmdk inherited type-check again:
  `onChange` and `onSelect` on `Command` and `CommandItem`, `defaultValue` on
  `CommandInput` and `CommandItem`; a `CommandInput` `defaultValue` is ignored,
  as in cmdk. An item without a `value` reports its text
  as `data-value` and to `onValueChange`, and two such items with the same text
  stay apart: each runs its own `onSelect`. Home and End jump to the first and
  last item, Alt+Arrow jumps to the first item of the next or previous group,
  and `CommandEmpty` shows while only `forceMount` items remain. One Escape
  closes a `CommandDialog`, `Combobox`, `ModelSelector`, `SearchDialog`,
  `MultiSelect` or an alert dialog, with text typed or not, and a dialog
  `onEscapeKeyDown` that calls `preventDefault` keeps it open with its text. A
  `Command` outside a dialog clears its text on Escape. An item a search leaves
  out leaves the page, as in cmdk, and returns in its written place. An empty
  search keeps every item, whatever a custom `filter` answers. With
  `shouldFilter={false}` or an empty search, items stay in the order you render
  them, and clearing a search puts that order back. Two items with the same
  `value` stay two items. `CommandSeparator` carries `cmdk-separator` and
  `role="separator"` again, and stays `aria-hidden`, so axe does not fail it
  inside the listbox. While a search ranks the list, the groups keep their
  place and the items outside a group come after them, a disabled item stays
  in front of the ranked items, and a `forceMount` item ranks as if it scored
  `0`, as in cmdk.
- **Select keeps its 0.3.0 props** - the trigger shows the chosen item's own
  children (an icon and a name) again, for items a component of your own renders
  once the list has opened; `SelectValue` takes an element as `placeholder`,
  `SelectContent` takes `forceMount` and `onCloseAutoFocus` (accepted and
  ignored) and marks its list with `data-radix-select-viewport`, and
  `SelectTrigger` and `SelectItem` take `asChild`, and `Select` takes `dir`,
  which `SelectContent` carries on its list. The HTML props Radix inherited
  (`onChange`, `onSelect`, `defaultValue`, and `value` on the trigger)
  type-check again.
- **Overlay positioning restored** - `PopoverContent`, `TooltipContent`,
  `HoverCardContent`, the menu contents (and their `SubContent`) and
  `SelectContent` with `position="popper"` place the popup again for
  `avoidCollisions`, `sticky`, `hideWhenDetached`, `collisionBoundary`,
  `updatePositionStrategy` and a per-side `collisionPadding`, which ui-sdk
  ignored. `hideWhenDetached` follows the trigger out of a clipping parent,
  and the popup follows the trigger across a changing `ref`. `PopoverAnchor`
  takes `virtualRef`, and `Tooltip` takes `disableHoverableContent` (also on
  `TooltipProvider`) and closes when the pointer leaves the trigger. A submenu
  and the menus of a vertical `Menubar` open on the end side again.
- **Overlays in plain jsdom** - opening a `Dialog`, `Sheet`, `Popover`, menu or
  `Select`, or toggling a `Collapsible` or `Accordion`, no longer throws in a
  test environment without `getAnimations` or `animate`, so consumer tests need
  no stubs. Without the Popover API, a popup is shown by a stand-in that only
  touches the popup itself: a trigger keeps its own inline `display`, a popup
  that gains its `popover` attribute after it renders is shown too, and
  closing it (or unmounting) gives back the inline `display` it had, such as
  `display: none`, unless a render wrote a different `display` while the popup
  was shown, which stays.
- **Dialogs in a `<form>`** - `Dialog`, `AlertDialog`, `Sheet` and `Drawer`
  render into `document.body` again, so they no longer nest inside a form. Their
  `*Portal` takes `container` as an element or a shadow root, and
  `container={null}` means `document.body`, as in Radix. A select, menu or
  popover inside the dialog renders into the same container, is not inert, and
  closes on Escape before the dialog does.
- **Dialog dismissal and close buttons** - `AlertDialog` takes `onFocusOutside`,
  every dialog runs `onFocusOutside` and `onInteractOutside` when focus moves
  outside it (and stays open, as in Radix), but not for the focus that returns
  to the trigger when it closes. `deferPointerDownOutside` is accepted without a
  warning and changes nothing, as 0.3.0's Radix never read it. A close
  button's `value` (a number or a list of strings too) is written to the button
  again.
- **Dialog dismiss timing** - a mouse press outside a `Dialog`, `Sheet` or
  `Drawer` closes it as the press starts (pointer down), and a touch press
  closes it on its click, as in Radix; it no longer waits for the pointer up.
  `onPointerDownOutside` and `onInteractOutside` get the pointer down in
  `detail.originalEvent`, for a touch press too (the popup still closes on the
  click). A Ctrl+left-click outside keeps the dialog open, as in Radix (it opens
  the context menu on macOS); a right-click never closed it. A press outside
  with any button other than the primary one (middle, back, forward) does not
  close a `Dialog`, `Sheet` or `Drawer` here, though Radix closed it: ui-sdk's
  modal layer reacts to the left button only. A `Popover`, `Select`,
  `DropdownMenu` and `HoverCard` already closed that way. The release the
  dialog sends to end the press at once goes to the page's root element
  without bubbling, so only `window` and `document` capture listeners see it,
  and a listener on the `<html>` element itself, in the target phase. A browser
  without `PointerEvent` gets none.
- **Popups open before their dialog takes focus** - a `Popover` that is open
  when its dialog first moves focus (`<Popover defaultOpen>` in a `Dialog`)
  stays open, as a `Select` and a menu did, however the focus gets there: the
  dialog's own pick, an `initialFocus` you pass, or a tap on the trigger.
  Focus that leaves a popup later still closes it. A `forceMount` panel does
  the same each time it opens again.
- **Trigger button props** - `DialogTrigger`, `SheetTrigger`, `DrawerTrigger`,
  `AlertDialogTrigger`, `PopoverTrigger`, `TooltipTrigger` and
  `CollapsibleTrigger` take `value`, `defaultValue`, `onChange` and `onSelect`
  again, as an HTML button does. `HoverCardTrigger` and `ContextMenuTrigger`
  take `defaultValue`, `onChange` and `onSelect`. `DialogClose`, `SheetClose`,
  `DrawerClose`, `AlertDialogAction` and `AlertDialogCancel` take all four as
  well. `NavigationMenuContent` takes `defaultValue`, `onChange`, `onSelect` and
  `deferPointerDownOutside` (accepted, no effect).
- **`Drawer` `snapToSequentialPoint`** - with it set, a fast swipe moves to the
  next snap point only, instead of passing over snap points.
- **InputOTP props from `input-otp`** - `InputOTP` takes again `render`,
  `placeholder`, `pasteTransformer`, `pushPasswordManagerStrategy`,
  `noScriptCSSFallback`, `nonce`, `onSelect` and every attribute of an input
  (`type`, `minLength`, `size`, `data-*`, `aria-*` and the rest), and
  `InputOTPSlot` takes the `defaultValue`, `onChange` and `onSelect` of a
  `div`. A `pattern` string is tested against the whole code, and `onComplete`
  runs when the code goes from short to full, whether typed or set by the
  parent, and not when a full code is edited.
- **`NavigationMenu` `activationMode` and `NavigationMenuTrigger` `value`** -
  `NavigationMenu` takes `activationMode`, which 0.3.0 passed on to its
  navigation-menu package (1.3 and later): `"manual"` opens a panel on a press
  only, so a hover does nothing and `delayDuration` has no effect, and
  `"automatic"` (the default) also opens on a hover. `NavigationMenuTrigger`
  takes the button's own `value` (a string, a number or a list of strings) and
  writes it on the button, as 0.3.0 did, where it read a string as the item to
  open: the item is always the `NavigationMenuItem` the trigger sits in.

## [0.3.0] - 2026-06-26

### Added

- **Release intelligence surface** - `/changelog`, `/releases`, `/rss.xml`, and
  `/atom.xml` expose one changelog source through HTML, GitHub release cards, and
  feed readers. `/docs/changelog` redirects to `/changelog`.
- **Agent-first surface** - `/robots.txt` allowing 11 AI crawlers,
  `/sitemap.xml`, `/llms.txt`, `/llms-full.txt`, JSON-LD on every page, PWA
  manifest, breadcrumbs, custom 404, canonical URLs per route, expanded root
  metadata (keywords, robots tuning, OG/Twitter site-level config).
- **Codebase health gate** - `react-doctor` CI workflow with PR annotations and
  score artifact, `pnpm doctor*` script suite, type-enforcement workflow on every
  issue.
- **Registry-item richness** - every `/r/<name>.json` now carries `version`,
  `stability`, optional `a11y` schema, optional inline `examples`. Top-level
  `/r/registry.json` carries `version` and `generatedAt`.
- **Site UX** - Header GitHub link, `/request-component` and `/report` pages with
  prefilled-GitHub-issue forms, per-component "Report a bug" button.
- **Brand** - `DESIGN.md` at repo root with the canonical brand and design
  guideline (color tokens, typography, motion, anti-patterns).
- **Agent skill** - `skills/vllnt-ui/` teaches AI coding harnesses how to consume
  `@vllnt/ui` and follow the design system. It acts as a table of contents:
  stable rules inline, with the live component set and deep docs fetched from
  `/r/registry.json`, `/llms.txt`, `/llms-full.txt`, and `DESIGN.md`.
- **Hooks + utility primitives** - `CopyButton` with `useCopyToClipboard`,
  `Banner` with `BannerAction`, `Kbd`, `EmptyState`, `DocumentSiblingNav`.
- **Pricing + identity cards** - `PricingTable`, `PricingPlan`,
  `HistoricalFigureCard`, `CivilizationCard`, and `CivilizationComparison`.
- **Newsletter** - `NewsletterSignup` with a state-machine driven submit flow.
- **AI compound families** - `ModelComparison`, `PromptTemplates`,
  `AgentActivity`, `AISidebar`, and `AIArtifact`.
- **Era / financial** - `EraComparison` and `TransactionList`.
- **Forms** - `Form`, `MultiSelect`, `SegmentedControl`, `TagsInput`, and
  `AutoReload`.
- **Educational** - `KnowledgeCheck` inline question runner.
- **Charts + timelines** - `GanttChart`, `ParallelTimeline`, `Timeline`,
  `TimelineItem`, `HistoricTimeline`, `InteractiveTimeline`,
  `ChronologicalTimeline`, and `TreeView`.
- **Document + reading** - `PrimarySourceViewer` compound family.
- **Maps + geography** - `Map2D`, `ChoroplethMap`, `RouteMap`, `HeatMapOverlay`,
  `GeographyQuizMap`, `MapTimeline`, `StoryMap`, and `Globe3D`.
- **Canvas foundation** - `CanvasShell`, `CanvasView`, `InfinitePlane`,
  `ViewportBookmarks`, `WorldBreadcrumbs`, `TopBar`, `LeftRail`, `RightDock`,
  `ZoomHud`, `MiniMapPanel`, and `WorkspaceSwitcher`.
- **Canvas selection + manipulation** - `SelectionHalo`, `SnapGuides`,
  `FloatingToolbar`, `MultiSelectLasso`, `FollowMode`, and `HandoffBeacon`.
- **Canvas spatial objects** - `ObjectCard`, `ObjectHandle`, `AnchorPort`,
  `ConnectorEdge`, `EdgeLabel`, and `GroupHull`.
- **Canvas collaboration primitives** - `LiveCursor`, `CommentPin`,
  `PresenceSyncIndicator`, `PresenceStack`, `SelectionPresence`, and
  `ThreadBubble`.
- **Inspector + dock panels** - `PropertySection`, `ObjectInspector`,
  `RelationshipInspector`, `RuntimeOverviewPanel`, `RoutingAssignmentPanel`, and
  `PolicyDeliveryPanel`.
- **Runtime overlays** - `AlertPulse`, `ThresholdRing`, `StickyMetric`,
  `HeatOverlay`, `StateBadgeOverlay`, `MetricCluster`, `JarvisDock`, and
  `ContextLens`.
- **Time navigation** - `TimelineScrubber`, `PlaybackGhost`,
  `BottomActivityStrip`, and `RunTimeline`.
- **Form primitives (18)** - `ButtonGroup`, `InputGroup`, `Field`, `Fieldset`,
  `Item`, `ColorPicker`, `CheckboxGroup`, `NativeSelect`, `ListBox`,
  `SearchField`, `TextField`, `PhoneInput`, `TimePicker`, `TimeField`,
  `DateField`, `DateRangePicker`, `RangeCalendar`, and `TagGroup`.
- **Charts / dataviz (5)** - `PieChart`, `RadarChart`, `GaugeChart`,
  `SankeyChart`, and `ContributionGraph` (joining the existing `BarChart` /
  `LineChart` / `AreaChart`).
- **AI primitives (3)** - `Reasoning`, `ChainOfThought`, and `PromptInput`.
- **Core primitives (7)** - `Typography`, `Link`, `Toolbar`, `Meter`, `QrCode`,
  `Grid`, and `Panel`.
- **Motion / effects (37)** - `BentoGrid`, `Sparkles`, `Typewriter`,
  `AnimatedList`, `Dock`, `MagneticButton`, `TextShimmer`, `AnimatedBeam`,
  `AnimatedTabs`, `ScrollProgress`, `ShimmerButton`, `ShimmerText`,
  `AnimatedGridPattern`, `AnimatedTestimonials`, `AnimatedTooltip`, `BlurReveal`,
  `CardFlip`, `Cursor`, `DotPattern`, `ExpandableCards`, `FloatingNavbar`,
  `GlassCard`, `GlassProgress`, `LiquidGlass`, `Magnetic`, `Meteors`,
  `Particles`, `ProgressiveBlur`, `RevealText`, `ScrambleText`, `ShineBorder`,
  `ShinyButton`, `SpinningText`, `SpotlightCard`, `TextAnimate`, `TextReveal`,
  and `TiltCard`.
- Total component count: **309** (up from 140).
- **OKLCH theming system** - color tokens migrated to the OKLCH color space, with
  13 runtime theme presets, a `/themes` web theme editor route, and a `/r/themes`
  endpoint. New public theme exports from `@vllnt/ui` (`THEME_PRESETS`,
  `DEFAULT_THEME_PRESET`, `CUSTOM_THEME_NAME`, `ThemePreset` / `ThemePresetName`,
  `useThemePreset`, `setThemePreset`, `setCustomTheme`) drive runtime preset
  switching and user-supplied custom themes.
- **Registry namespacing** - `registry.json` is published under the `@vllnt`
  namespace for the shadcn registry index, so items install under the `@vllnt`
  prefix.
- **Localized routes** - English and French docs via `next-intl`, served under
  `/en` and `/fr` locale prefixes.
- **Starter templates gallery** - `/templates` showcases ready-to-use starter
  templates.
- **Component playground** - a per-component `playground` route renders an
  interactive playground with an embedded Storybook view.
- **Static docs search** - `Pagefind` powers fully static, client-side search
  across the docs.
- **MCP server** - `/mcp` exposes a Model Context Protocol JSON-RPC endpoint
  (`tools/list`, `tools/call`) so MCP clients can discover and invoke registry
  tools.
- **Agent / SEO surface** - comparison pages under `/vs` (shadcn, vercel-ai-sdk,
  assistant-ui), `/design.txt` and `/r/design.json` for the design system,
  `/api/badge` for status badges, and `/api/oembed` for oEmbed embeds.

### Changed

- **BREAKING - React 19 required.** The peer dependency moved to `react` /
  `react-dom` `>=19`; **React 18 is no longer supported**. Components migrated
  from `React.forwardRef` to the React 19 ref-as-prop pattern, and `useContext`
  → `use()`. React-18 consumers must upgrade to React 19.
- **Internal quality sweep** - cleared the react-doctor backlog:
  `no-react19-deprecated-apis` 456 → 0, plus state/effect warnings
  (`useEffectEvent` for effect-captured handlers, derived-state, cascading
  `setState`) and structural warnings (giant-component splits, render-in-render,
  polymorphic children, passive listeners).
- **Shared internals** - extracted reusable hooks/utilities (reference-counted
  body-scroll-lock fixing a multi-overlay unlock bug, escape-key, live-date,
  cached `Intl` formatters, clipboard migration) and a Zod parse seam for the
  registry shape.
- Registry installs use a **hybrid CLI strategy** - leaf component source is
  inlined, sibling registry items resolve via `@vllnt/ui` to keep installs
  minimal and dedupe shared primitives.

### Fixed

- **Docs sidebar dropped components** - the registry category union omitted four
  categories (`ai`, `billing`, `data-display`, `educational`), silently hiding
  ~32 components from the docs sidebar; all now render, with a structural
  fallback so a missing category can no longer regress.
- **Theme-adaptive chart colors** - `CandlestickChart` and `SparklineGrid`
  series colors now follow the active theme and dark mode instead of hardcoded
  values.

## [0.2.1] - 2026-04-21

### Fixed

- **Public API:** `ProgressCard` now re-exported from `@vllnt/ui` - it shipped
  in `0.2.0`'s tarball but was missing from the barrel, so
  `import { ProgressCard } from "@vllnt/ui"` resolved to `undefined`.

### Docs

- Correct casing for the AI family (`AIChatInput`, `AIMessageBubble`,
  `AISourceCitation`, `AIStreamingText`, `AIToolCallDisplay`) and `SocialFAB`
  across README, package README, CHANGELOG, and `llms-full.txt`.

## [0.2.0] - 2026-04-21

### Added

- **AI family** - `AIChatInput`, `AIMessageBubble`, `AISourceCitation`,
  `AIStreamingText`, `AIToolCallDisplay`, `ThinkingBlock`, `ModelSelector`.
- **Financial family** - `CandlestickChart`, `MarketTreemap`, `OrderBook`,
  `TickerTape`, `SparklineGrid`, `WalletCard`, `Watchlist`.
- **Ops / Status family** - `StatusBoard`, `StatusIndicator`, `LiveFeed`,
  `WorldClockBar`, `SeverityBadge`, `RoleBadge`, `ScopeSelector`.
- **Billing & Plans family** - `SubscriptionCard`, `PlanBadge`, `CreditBadge`,
  `UsageBreakdown`.
- **Animation family** - `AnimatedText`, `BorderBeam`, `Marquee`,
  `NumberTicker`, and a standalone spinner library exported via `Spinner`.
- **Educational family** - `Flashcard`, `Stepper`, `Tour`, `Annotation`,
  `CompletionDialog`, `TruncatedText`, `TableOfContentsPanel`.
- **Form additions** - `DatePicker`, `FileUpload`, `NumberInput`,
  `PasswordInput`, `InlineInput`, `Combobox`, `Rating`.
- **Data / metric additions** - `DataTable`, `DataList`, `StatCard`,
  `MetricGauge`, `ActivityHeatmap`, `ActivityLog`.
- **App shell additions** - `CategoryFilter`, `FilterBar`, `CookieConsent`,
  `Slideshow`, `CountdownTimer`, `AvatarGroup`, `FloatingActionButton`,
  `SocialFab`, `KeyboardShortcutsHelp`, `ShareDialog`, `HorizontalScrollRow`,
  `ViewSwitcher`.
- Total component count: **144** (up from 93).
- Full Storybook integration with E2E smoke tests in CI.
- OG image generation for every registry page.
- Signed provenance attestations on every published artifact (sigstore).

### Changed

- Documentation domain moved to `ui.vllnt.com` / `storybook.vllnt.ai`.
- Default package registry is the public npm registry (no longer GitHub
  Packages).
- README component tables expanded to cover all 144 components organized by
  family.

### Fixed

- Publish workflow now uses `npx --yes npm@latest publish` so OIDC trusted
  publishing survives GitHub runners that ship pre-11.5.1 npm.

## [0.1.11] - 2026-04

### Fixed

- Re-extract tarball path from `pnpm pack` output for publish step.

## [0.1.10]

### Changed

- Switched to `pnpm pack` and `npm publish` flow to support `publishConfig` with
  OIDC auth.

## [0.1.9]

### Fixed

- Use `pnpm publish` and repair release creation step in CI.

## [0.1.8]

### Fixed

- Annotated tags and `--notes-file` for release creation.

## [0.1.7]

### Added

- `HorizontalScrollRow`, `ViewSwitcher`, and `useHorizontalScroll` hook.

### Fixed

- `Comparison`: defensive prop validation to prevent runtime crash on malformed
  input.

## [0.1.6]

### Fixed

- Bundle-free build to preserve per-file `"use client"` directives in published
  chunks.

## [0.1.5]

### Fixed

- Add `"use client"` to all dist JS including `index.js`.

## [0.1.4]

### Fixed

- Exclude `index.js` from `"use client"` banner.

## [0.1.3]

### Fixed

- Add `"use client"` directive to published dist chunks.

## [0.1.2]

### Added

- Initial public publish to the public npm registry.

[0.6.0]: https://github.com/vllnt/ui/releases/tag/v0.6.0
[0.5.0]: https://github.com/vllnt/ui/releases/tag/v0.5.0
[0.4.0]: https://github.com/vllnt/ui/releases/tag/v0.4.0
[0.3.0]: https://github.com/vllnt/ui/releases/tag/v0.3.0
[0.2.1]: https://github.com/vllnt/ui/releases/tag/v0.2.1
[0.2.0]: https://github.com/vllnt/ui/releases/tag/v0.2.0
[0.1.11]: https://github.com/vllnt/ui/releases/tag/v0.1.11
[0.1.10]: https://github.com/vllnt/ui/releases/tag/v0.1.10
[0.1.9]: https://github.com/vllnt/ui/releases/tag/v0.1.9
[0.1.8]: https://github.com/vllnt/ui/releases/tag/v0.1.8
[0.1.2]: https://github.com/vllnt/ui/releases/tag/v0.1.2
