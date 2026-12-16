# Upgrading from 0.5.0 to 0.6.0

## 1. Rename your dock imports to `CommandDock`

Replace `JarvisDock` with `CommandDock` in imports and JSX. Rename imported
types to `CommandDockAction`, `CommandDockLabels`, `CommandDockProps`, and
`CommandDockTone`. The props stay the same.

```tsx
import { CommandDock, type CommandDockProps } from "@vllnt/ui";
```

If you use the shadcn registry, use `/r/command-dock.json` in place of
`/r/jarvis-dock.json` for new installs.

# Upgrading from 0.4.0 to 0.5.0

`@vllnt/ui` 0.5.0 keeps the flat monochrome default theme from 0.4.0 and removes
`next/*` imports from the root entry behind a framework adapter. Most apps only
need to check two things: import `@vllnt/ui/flow-diagram.css` if you render
`FlowDiagram`, and wrap Next.js apps in `NextAdapter` from
`@vllnt/ui/adapters/next` to keep client-side navigation and `/_next/image`.

The full list of changes is in [CHANGELOG.md](./CHANGELOG.md).

## 1. Check your peer dependencies

Peer dependency ranges are unchanged from 0.4.0 to 0.5.0. The 0.6.0 canary
adds two optional peers for the AI SDK adapter.

| Peer          | 0.4.0                | Current range                                                     |
| ------------- | -------------------- | ----------------------------------------------------------------- |
| `react`       | `>=19.0.0`           | `>=19.0.0` (unchanged)                                            |
| `react-dom`   | `>=19.0.0`           | `>=19.0.0` (unchanged)                                            |
| `next`        | `>=15.0.0`, optional | `>=15.0.0`, optional (only needed for `@vllnt/ui/adapters/next`)  |
| `next-themes` | `>=0.4.0`, required  | `>=0.4.0` (unchanged)                                             |
| `tailwindcss` | `^3.4.0`             | `^3.4.0` (unchanged; Tailwind v4 is not supported yet)            |
| `ai`          | —                    | `7.1.1`, optional (0.6.0 canary, only for the AI SDK adapter)      |
| `@ai-sdk/react` | —                  | `4.0.196`, optional (0.6.0 canary, only for the AI SDK adapter)    |

```bash
pnpm add @vllnt/ui@0.5.0
```

The root entry and all component subpaths no longer import `next/link`,
`next/image`, or `next/navigation`. Non-Next apps (such as Vite, Remix, or
Astro) now work out of the box without aliasing `next/*` to stubs. If you
previously added `next/*` Vite aliases for 0.4.0, you can remove them unless
your app imports `@vllnt/ui/adapters/next`.

## 2. Breaking: `FlowDiagram` requires `@vllnt/ui/flow-diagram.css`

`FlowDiagram` needs the `@xyflow/react` stylesheet. In 0.4.0 the built component
imported it, which broke Node ESM / Pages Router builds without
`transpilePackages` (#820) and added 15.9 KB of render-blocking CSS to apps that
never render a diagram (#995). In 0.5.0, neither the JS bundle nor
`@vllnt/ui/styles.css` loads it.

- **If you render `FlowDiagram`**, import the stylesheet once next to
  `@vllnt/ui/styles.css`, or the diagram renders unstyled:

  ```ts
  import "@vllnt/ui/styles.css";
  import "@vllnt/ui/flow-diagram.css";
  ```

  In CSS, `@import "@vllnt/ui/flow-diagram.css";` works the same. You can also
  drop `transpilePackages: ["@vllnt/ui"]` from `next.config`.
- **If you do not render `FlowDiagram`**, no change is needed (`styles.css`
  drops from 43.9 KB to 28.0 KB minified; 7.3 KB to 4.8 KB gzipped).
- **If you installed `FlowDiagram` from the shadcn registry**, you are not
  affected: the copied `flow-diagram-content.tsx` still imports the stylesheet.

## Set up the framework adapter

Components no longer import `next/*` directly (#737). Instead, they read links,
images, pathname, search params, and navigation from `UIProvider` (exported from
`@vllnt/ui`).

### Next.js apps

Wrap your root layout in `NextAdapter` from `@vllnt/ui/adapters/next`:

```tsx
// app/layout.tsx
import { NextAdapter } from "@vllnt/ui/adapters/next";

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <NextAdapter>{children}</NextAdapter>
      </body>
    </html>
  );
}
```

`NextAdapter` supplies `next/link`, `next/image`, `usePathname`,
`useSearchParams`, and `useRouter` (`push`/`replace`). Only components that read
query parameters (such as `SearchBar` and `ViewSwitcher`) invoke
`useSearchParams`; wrap those components in a `Suspense` boundary on statically
rendered routes (routes without them continue to prerender statically without
an extra `Suspense`).

Without `NextAdapter`, the components below still work, but links render as
plain `<a>` tags (full page reloads, no prefetching), images render as lazy
`<img>` elements (skipping `/_next/image`), and pathname/query hooks start empty
on the server and first hydration render before syncing to `window.location`:

- **Link & image components:** `Breadcrumb` (`linkComponent` now defaults to
  `AdapterLink`), `ContentCard` (`BlogCard`), `Pagination`, `ProfileSection`,
  and `SiteFooter`.
- **Path-reading components:** `LangProvider`, `CategoryFilter`, `Sidebar`, and
  `NavbarSaas` (an explicit `Sidebar` `pathname` or item `current` still
  overrides the URL).
- **Search-param components:** `SearchBar` and `ViewSwitcher`.
- **Site header:** `SiteHeader`, including its network panel and switcher
  (explicit `currentHref` and `current` still work without a provider).

### Non-Next apps

No provider is required: by default, links are plain `<a>` elements, images are
lazy `<img>` elements, and hooks read/update the browser History API. To wire up
another router (such as React Router or TanStack Router), pass a module-level
constant `UIAdapter` object to `UIProvider`:

```tsx
import { type UIAdapter, UIProvider } from "@vllnt/ui";

const adapter: UIAdapter = {
  Link: RouterLink,
  usePathname: useRouterPathname,
  useNavigate: useRouterNavigate,
};

export function App({ children }: { children: React.ReactNode }) {
  return <UIProvider adapter={adapter}>{children}</UIProvider>;
}
```

Every `UIAdapter` member (`Link`, `Image`, `usePathname`, `useSearchParams`,
`useNavigate`) is optional; omitted members keep the browser defaults. Always
define the `adapter` object at module scope rather than inline during render so
hook selection stays stable across renders.

## 3. Opt-in glass (`data-glass="on"`)

Flat remains the default theme in 0.5.0. To opt in to translucent glass
surfaces, set `data-glass="on"` on `<html>` (app-wide) or on a specific
container or surface:

```html
<html data-glass="on">
```

- `data-glass="off"` and `material="solid"` (`data-material="solid"`) always
  override a parent glass scope back to solid.
- Glass automatically falls back to opaque solid surfaces (and hides the
  `LiquidGlass` sheen) under `prefers-reduced-transparency: reduce`,
  `prefers-contrast: more`, `forced-colors: active`, and in browsers without
  `backdrop-filter` support (#1159). Under `prefers-reduced-motion: reduce`,
  glass motion stops.

## 4. Spatial foundations, `data-input`, and hit areas

0.5.0 ships spatial depth roles (`--depth-z-0-*` through `--depth-z-4-*`,
`--color-border-strong`), target-size tokens (`--size-target-pointer` 24 px,
`--size-target-touch` 44 px, `--size-target-spatial` 60 px), and input-mode
sizing (#846, #849):

- Set `data-input="pointer" | "touch" | "spatial"` on `<html>` to pick the
  target-size mode (`--target-min` becomes 24 px, 44 px, or 60 px). Without
  `data-input`, a coarse pointer automatically activates touch sizing.
- Interactive atoms (`Button`, `Toggle`, `Switch`, `Slider` thumb, `Link`
  `size="lg"`) use `HIT_AREA` to expand their transparent `::after` hit target
  to `--target-min` without changing visual layout. Dense controls (`Calendar`,
  `ToggleGroup`, `Toolbar`, `ButtonGroup`, `TagGroup`, `SiteFooter` link lists)
  apply `HIT_AREA_DENSE` to stay at 24 px. If you render your own tightly packed
  row of buttons closer than 44 px apart, add `HIT_AREA_DENSE` to the row.
- `Input`, `NativeSelect`, `SelectTrigger`, `TabsTrigger`, and
  `SegmentedControlItem` follow `min-height: var(--target-min)` in touch and
  spatial modes (pass `min-h-0` on fields to opt out).
- **Static `Badge` hover:** `Badge` and `badgeVariants` no longer change fill on
  hover (#848). If you apply `badgeVariants` to an interactive link or button,
  add the hover fill class (`hover:bg-primary/80`, `hover:bg-secondary/80`,
  `hover:bg-destructive/80`, or `hover:bg-destructive/15`) to its `className`.

## 5. Deprecated in 0.5.0

These stay available for every 0.x release and will not be removed before the
next major version:

- **`elevation.*` design tokens** (`designTokens.elevation` in `@vllnt/ui-core`
  and `tokens.json`, #846): use `shadow.raised` (`--shadow-raised`) instead of
  `elevation.sm`, and `shadow.overlay` (`--shadow-overlay`) instead of
  `elevation.md` / `elevation.lg`. (`shadow.*` is empty in the flat default;
  copy the previous value into your own theme if you want drop shadows.)
- **`AgentActivity` `labels.collapse`** (#1052): the details toggle now keeps a
  single accessible name from `labels.expand` paired with `aria-expanded`, so
  `labels.collapse` is no longer read. Delete it from `labels` when convenient.

## 6. Runtime updates and resolved 0.4.0 known limitations

- **`@ui-sdk/core` and `@ui-sdk/react` bumped `0.1.0-beta.7` → `0.1.0-beta.23`**
  (#735) with no public API changes.
- **Pages Router ESM builds (#820) resolved:** `next build` in a Pages Router
  app that imports `@vllnt/ui` no longer fails with `ERR_MODULE_NOT_FOUND` for
  `next/link` or `ERR_UNKNOWN_FILE_EXTENSION` for `.css`; `transpilePackages` is
  no longer required.
- **Modal unmount timing (#826) resolved:** closing `Dialog`, `AlertDialog`,
  `Sheet`, `Drawer`, `CommandDialog`, `KeyboardShortcutsHelp`,
  `TableOfContentsPanel`, or the `FlowDiagram` fullscreen view now waits only
  for the panel's and veil's own exit animations rather than descendant finite
  animations (such as a long progress bar).

## 7. New component and shell highlights

- **`AudioPlayer`** (#473): audio player with keyboard seeking, elapsed/total
  time, optional transcript, and announced load errors.
- **Neutral and composable `Callout`** (#474): `variant="neutral"` renders a
  theme-driven left border and text color on a transparent surface; pass a
  `header` node for custom header/body markup or `header={null}` for a custom
  body alone. Existing `Callout` usages are unchanged.
- **`LauncherDock`** (#875): centred bottom floating launcher bar (`@vllnt/ui/launcher-dock`)
  with shortcut display, hide-on-scroll, hide-while-editing, and opt-in glass.
- **Shared site shell & registry parts** (#770, #871, #872): `themeCookie`
  across `SiteShell` / `SiteFrame` / `SiteThemeProvider` / `SiteShellStatic`,
  `themeCookieScript` / `themeCookieString` from `@vllnt/ui/theme-cookie`,
  `data-shell-slot` + `data-*` passthrough, `ShellLinkEvents`, switcher
  `description`/`status`/`health`/`mark`/`renderNetworkLabel`, and individual
  site shell parts installable via the shadcn registry.

---

# Upgrading from 0.3.0 to 0.4.0

`@vllnt/ui` 0.4.0 keeps the 0.3.0 API: every one of the 1,343 names the root
entry exports in 0.3.0 is still exported (0.4.0 adds 234, 1,577 in all). What
changes is the look (a flat, monochrome default theme, with glass opt-in), the
engine under the interactive components (ui-sdk instead of Radix, cmdk
and vaul), six components that got a new implementation, a few peer ranges, the
runtime dependencies and some accessibility behaviour. Work through the steps
below in order; most apps only need steps 1 to 4.

The full list of changes is in [CHANGELOG.md](./CHANGELOG.md).

## 1. Check your peer dependencies

| Peer          | 0.3.0                | 0.4.0                                       |
| ------------- | -------------------- | ------------------------------------------- |
| `react`       | `>=19.0.0`           | `>=19.0.0` (unchanged)                      |
| `react-dom`   | `>=19.0.0`           | `>=19.0.0` (unchanged)                      |
| `next`        | `>=14.0.0`, optional | `>=15.0.0`, optional                        |
| `next-themes` | `>=0.4.0`, optional  | `>=0.4.0`, **required**                     |
| `tailwindcss` | `>=3.0.0`            | `^3.4.0` (Tailwind v4 is not supported yet) |

```bash
pnpm add @vllnt/ui@0.4.0 next-themes@latest
```

The root entry imports `next/link`, `next/image` and `next/navigation`. Apps
that do not use Next.js alias them (see the README).

The 0.3.0 ranges are not coming back. Each one was tried against the packed
0.4.0 in a consumer app, and none gives an app that works:

- **`next` `>=14.0.0`.** Next 14.2 peers React 18 and ui-sdk needs React 19, so
  no supported setup exists. With React 19 anyway, its app router prerenders
  Card, Button, Badge, Tabs and Pagination but fails on Dialog and Carousel
  (`TypeError: i is not a function`), and its pages router cannot build the
  root entry (`Global CSS cannot be imported from within node_modules`, from
  the FlowDiagram stylesheet). Next 15.0.0 and 16.4 build and prerender a page
  with Card, Tabs, Dialog, Carousel and Pagination, so `>=15.0.0` stays.
- **`tailwindcss` `>=3.0.0`.** Tailwind 3.0, 3.1, 3.2 and 3.3 build the preset
  and `styles.css`, but their CSS lacks the 20 `size-*` rules, 6 `has-[...]`
  rules and the `text-balance` rule the components need. Tailwind 3.0 also
  leaves 98 `<alpha-value>` placeholders in the colours.
- **`next-themes` as an optional peer.** `ThemeProvider`, `Toaster`,
  `ThemeBar`, `ThemeToggle` and `FlowDiagram` import it at module level.
  Without it a webpack build of the root entry fails on all five with
  "Can't resolve 'next-themes'", and a Turbopack build fails as soon as the
  app imports one of them.

## 2. Load the stylesheet

The theme tokens and font variables live in `@vllnt/ui/styles.css`. Import it
once, as in 0.3.0:

```ts
import "@vllnt/ui/styles.css";
```

`styles.css` now defines `--font-sans`, `--font-display` and `--font-mono` on
`:root`. If your app defines variables with these names, declare yours later in
the cascade (or on `body`) so they win.

Tailwind also has to scan the compiled components. Spread the preset's `content`
into yours, next to your own paths:

```ts
// tailwind.config.ts
import uiPreset from "@vllnt/ui/tailwind-preset";

export default {
  presets: [uiPreset],
  content: ["./src/**/*.{ts,tsx}", ...uiPreset.content],
};
```

Tailwind 3 ignores a preset's `content` once your config sets its own. Without
the spread the library's classes, including `animate-in` and `animate-out`, are
missing from your CSS. `uiPreset.content` names the compiled components wherever
the package is installed (hoisted, linked or nested), so it replaces a
`./node_modules/@vllnt/ui/dist/**/*.js` path, which misses a package that sits
in a parent folder. The 0.3.0 README said the preset adds these paths by itself;
that was wrong for any config that sets `content`.

## 3. Check the look: the default theme is flat

No export, prop or class name changes. The values behind the tokens do, so every
screen looks different. Update visual snapshots, and check these:

1. **Fonts.** `--font-sans` and `--font-mono` are one JetBrains Mono stack with
   system mono fallbacks. No font file is shipped: load JetBrains Mono yourself,
   or override both variables.
2. **Radius.** `--radius` is 0.375rem. `rounded-lg`, `rounded-md` and
   `rounded-sm` are 6, 4 and 2 px (they were 8, 6 and 4 px). With the preset,
   `rounded-xl`, `rounded-2xl` and `rounded-3xl` are the surface radius (6 px).
3. **Shadows.** `--shadow-raised`, `--shadow-overlay` and `--shadow-floating` are
   empty (`0 0 #0000`). With the preset, every `shadow-*` step reads them, so
   `shadow-lg` draws nothing in the default theme. Draw a surface edge with
   `border`; a theme that sets the three tokens brings shadows back.
4. **Type.** Headings weigh 500. Body is 14 px, h1 20 px, display 28 px.
5. **Colours.** Light foreground and primary are `#000`; dark are `#fff`. Dark
   surfaces are pure black: `--background`, `--card`, `--popover`, `--muted`,
   `--sidebar` and `--pill` are `#000`, and `--secondary`, `--accent` and
   `--border` are `#262626`. `--muted-foreground` is `#a3a3a3` in dark, which
   keeps AA on those fills. Your own `bg-card` or `bg-popover` panels need a
   `border` to show their edge, and a skeleton, track or handle needs
   `bg-secondary`, not `bg-muted`, which is the page color in dark.
6. **Contrast tokens.** In light, `--muted-foreground`, `--destructive` and
   `--input` are darker; in dark, `--destructive` and `--input` are lighter. Text
   and control borders reach WCAG AA.
7. **New roles.** `--sidebar`, `--pill`, `--pill-border`, `--composer-border` and
   `--status-*` exist in both modes. A theme that does not set them inherits
   these values.
8. **Maia theme** (`@vllnt/ui/themes/products.css`) is Ink and is the same as the
   default: keep or drop `data-theme="maia"`. `paas` keeps the core neutrals with
   its own JetBrains Mono stack.

### Glass is opt-in

0.3.0 had no glass. In 0.4.0 `:root` and `.dark` hold the solid values of the
glass tokens, so a part with `material="glass"` draws solid. To get glass, set
`data-glass="on"` on `<html>` (everywhere) or on one surface. `GlassCard`,
`GlassPanel`, `GlassProgress` and `LiquidGlass` set it on their own root.
`material="solid"` and `data-glass="off"` always win, and glass turns solid by
itself under `prefers-reduced-transparency`, `prefers-contrast: more`,
`forced-colors: active` and in browsers without `backdrop-filter`.

For your own surfaces, use the glass utilities shipped in
`@vllnt/ui/styles.css`: the base surface for bars and panels, floating for
docks, dense for body text and control borders, and scrim for veils. Apps that
tried a 0.4.0 canary should replace its size-based glass utilities with these
surface variants, and can drop a `data-glass="off"` set only to get solid.

## 4. Packages no longer installed

`@vllnt/ui` now installs 12 runtime packages instead of 45. These are gone: the
23 `@radix-ui/react-*` packages, `cmdk`, `vaul`, `react-day-picker`,
`react-resizable-panels`, `sonner`, `input-otp`, `embla-carousel-react`,
`@hookform/resolvers`, `class-variance-authority`, `clsx`, `qrcode` and `zod`.
Their jobs now go to ui-sdk or to small helpers in the package. If your app
imports any of them directly, add it to your own `package.json`. In particular,
`Form` validates any Zod 4 schema you pass, but your app now installs `zod`
itself.

Two more changes to dependencies:

- The Tailwind preset no longer imports `tailwindcss-animate`. 0.3.0 imported
  it without declaring it: it was only a dev dependency, which apps do not
  install, and the 0.3.0 README did not list it under Install or Peer
  Dependencies. An app without it failed to build with this error, which names
  the wrong cause:
  `Package subpath './tailwind-preset' is not defined by "exports"`. The
  animation utilities are built in; drop the package unless you use it
  yourself.
- `lucide-react` is `^0.468.0 || ^1.73.0` (0.3.0 had `^0.468.0`). An app on
  0.468.x or 1.73 and up shares its copy with `@vllnt/ui`; an app on another
  version gets a second copy for the package's own icons. It matters only if
  your app also imports it; pin one version app-wide.

`AspectRatio` is a plain component now and works in Server Components.

## 5. From Radix to ui-sdk

The interactive components are built on ui-sdk instead of Radix, cmdk
and vaul. Exports, props and class names stay the same, and the Radix-facing DOM
is kept (`data-state` values, `--radix-*` CSS variables,
`data-radix-scroll-area-viewport`), so most apps change nothing. Check these:

1. **Selectors on portals.** `Dialog`, `AlertDialog`, `Sheet` and `Drawer` still
   render into `document.body` by default, so they never nest inside a
   `<form>`. Their `*Portal` takes `container` (an element or a shadow root) to
   pick another target, and `container={null}` means `document.body`, as in
   Radix. Every other popup (`Popover`, `Tooltip`, `HoverCard`, the menus,
   `Select`) renders in place, in the browser top layer, not at the end of
   `<body>`. CSS or tests that look for that content as a direct child of
   `body`, or for `[data-radix-popper-content-wrapper]`, find it next to its
   trigger instead. The exception is a popup inside a dialog panel: ui-sdk
   hands the dialog's container to every popup in the panel, so a `Select`,
   menu or `Popover` there renders into `document.body` (or the `container`
   you gave), still reachable and still closing before the dialog on Escape.
   Their `*Portal` exports still exist and render their children.
2. **Scroll lock and the rest of the page.** A modal sets `overflow: hidden` on
   `<html>` and marks everything outside it `inert` and `aria-hidden="true"`
   (live regions and popups that open from inside the panel stay as they are; a
   modal opened above another hides the one below).
   Selectors on `body[data-scroll-locked]` no longer match; `aria-hidden`
   siblings match as they did with Radix. The page is interactive as soon as a
   modal starts to close, so a click made during the exit reaches it.
3. **Focus timing in tests.** Focus enters a popup one animation frame after
   the press that opens it. Wrap focus assertions in `waitFor`.
4. **Your own Radix imports.** `@vllnt/ui` no longer installs any
   `@radix-ui/*` package, `cmdk` or `vaul` (see step 4).
5. **Building your own parts.** Use the exported helpers (`Slot`,
   `asChildProps`, `withDataAttributes`, `openState`, `createMenuParts`, …) the
   same way the kit's components do; see `src/lib/ui-sdk.tsx`.

Known differences that remain:

- `ToggleGroup` and `UnstyledToggleGroup`: a disabled item stays focusable
  with the arrow keys (it reports `aria-disabled` instead of `disabled`, so
  style it with `data-[disabled]:`, not `disabled:`), the root has no `tabindex`, and the arrow keys follow `orientation`: Left and
  Right in a horizontal group (the default), Up and Down in a vertical one.
- `DropdownMenu`, `ContextMenu` and `Menubar`: an open menu leaves pointer
  events on the rest of the page, so a trigger under the pointer keeps its
  hover colour while its menu is open. Radix turned pointer events off outside
  the menu.
- `DropdownMenu`, `ContextMenu` and `Menubar`: `SubTrigger` accepts `textValue`
  and ignores it. The ui-sdk sub trigger has no label prop, so typeahead reads
  the trigger's own text and can still land on a disabled one. Picking the radio
  item that already holds the value runs its `onSelect` and the group's
  `onValueChange`, as Radix did, but not with `closeOnSelect={false}` (a
  ui-sdk prop Radix had no equivalent for): ui-sdk reports nothing then.
- `Menubar`: Radix's internal `__scopeMenubar` prop is not accepted. It was
  never public API.
- Menu radio groups: Radix typed `defaultValue` as the HTML prop and did
  nothing with it. A string now selects that item, as ui-sdk does. A number or a
  list is accepted and ignored.
- `Slider`: the thumb is a native range input, and `role="slider"` is on that
  input. It carries `aria-valuenow`, `aria-valuemin` and `aria-valuemax` as in
  0.3.0, and they follow the keyboard and a controlled `value`. In a range,
  each thumb reports the slider's own `min` and `max`, not the neighbouring
  thumb's limit that the input's `min` and `max` hold. `aria-valuetext` is the
  value as text.
- `Slider` `preserveThumbOrder` and `RadioGroupItem` `checked` are accepted and
  ignored: a range slider's thumbs always stop at their neighbours, and the
  group's `value` decides which item is checked.
- `asChild` on `Switch`, `Checkbox`, `RadioGroupItem`, `Slider` and `ScrollBar`
  is new in 0.4.0. In 0.3.0 these parts always rendered their own children,
  which replaced your element, so it never worked. Now your single child
  becomes the element, and the control's own thumb, check mark, dot or scroll
  thumb goes inside it when that element has no children of its own. Give it
  children to place them yourself. On `Slider`, your element's own children stay
  inside it, after the track and thumbs.
- A range `Slider` is new too: 0.3.0 drew one thumb whatever the value, so a
  range posted a single `name[]`. Now every value has its own thumb and posts
  one input named `name[]`, in order. A disabled range `Slider` posts nothing;
  0.3.0 posted its values anyway.
- `onChange` on `RadioGroup`, `Switch` and `Checkbox`: as in 0.3.0, inside a
  form a change the user makes bubbles from the control's form input, so
  `<form onChange>` and react-hook-form's `register()` on a `RadioGroup` hear
  it. Outside a form nothing bubbles. It does not fire when the app changes
  `value` or `checked` itself, nor for an `asChild` element that is not a form
  control (use `onValueChange` or `onCheckedChange`). Like Radix, `onChange` on
  `Switch` or `Checkbox` themselves stays on the button and never fires; put it
  on a parent or the form.
- Inside a form, a parent's `onClick` hears one click for each change a
  `Switch`, `Checkbox` or `RadioGroupItem` makes, as in 0.3.0: the control keeps
  its own click from rising and the form input's click rises in its place, so
  `event.target` is that input. A click on a radio that is already checked
  changes nothing, so the parent hears none. An `onClick` on the control that
  calls `stopPropagation` keeps the click from the parent, and its `onChange`
  with it.
- `Slider` `onValueCommit` fires on every key step, as in 0.3.0, and once at
  the end of a drag.
- `SegmentedControl` `rovingFocus` is accepted and ignored: the arrow keys always
  move between items.
- `SegmentedControl` holds a hidden native radio in each item
  (`aria-hidden="true"`, 1 px, no label, `tabindex="-1"`) so it takes part in
  forms; the 0.3.0 `ToggleGroup` it was built on had none. `Checkbox`, `Switch`
  and `RadioGroup` hold one too, now outside a form as well (Radix rendered
  theirs only inside one). A test that checks touch targets or counts
  focusable elements should skip `[aria-hidden="true"]`.
- `NavigationMenu`: the open viewport is drawn by a fixed-position layer, so
  text in it can antialias differently (greyscale instead of subpixel). With the
  default `activationMode="automatic"`, a panel opened by a press stays open
  after the pointer leaves (Radix closed it about 150 ms later, unless the
  pointer reached the panel). A mouse or touch press on a panel that a hover
  opened keeps it open (Radix closed it); a keyboard press still closes it.
- `Rating` with `readOnly`: its radios carry `aria-disabled` and are left out of
  the tab order, instead of the `disabled` attribute.
- `Meter` is a client component.
- Radix-only props that ui-sdk has no counterpart for are accepted and ignored:
  `dir` (except on the menus and `Select`, see below), `skipDelayDuration`, and vaul's
  drawer options except `snapToSequentialPoint`. Of those, `onDrag` and `onRelease` never run,
  `closeThreshold`, `fadeFromIndex` and `handleOnly` change nothing, and
  `shouldScaleBackground` no longer scales a `[vaul-drawer-wrapper]` element
  (ui-sdk drawers decide on their own how far a swipe closes them). The other
  eight vaul options are dropped for these reasons: `disablePreventScroll`,
  `noBodyStyles`, `preventScrollRestoration` and `scrollLockTimeout` (ui-sdk
  owns scroll locking: `overflow: hidden` on `<html>`, with no timeout, body
  styles or scroll position to restore); `fixed` and `repositionInputs` (vaul
  workarounds for the on-screen keyboard that ui-sdk has no counterpart for);
  `nested` (a drawer inside a drawer is a plain second drawer); and
  `setBackgroundColorOnScale` (it goes with `shouldScaleBackground`, which
  scales nothing).
- Popper props on `PopoverContent`, `TooltipContent`, `HoverCardContent`, the
  menu contents (and their `SubContent`) and `SelectContent` with
  `position="popper"`: `avoidCollisions`, `sticky`, `hideWhenDetached`,
  `collisionBoundary`, `updatePositionStrategy` and a per-side
  `collisionPadding` work again. A popup is placed by ui-sdk until one of them
  is set to something other than its default. `hideWhenDetached` hides the
  popup once its trigger scrolls out of a clipping parent (an `overflow: auto`
  box), not only out of the viewport. `SelectContent` reads `collisionPadding`
  with `position="popper"` only. Three gaps remain: a submenu placed this way
  lines its top edge up with its trigger, not its first item; a context menu
  opened from the keyboard sits at the last pointer position; and inside a
  `container` that is scaled or has a transform the popup lands offset, so
  leave the popper props at their defaults there.
- A submenu opens on the end side (the left in a right-to-left page), and the
  menus of a vertical `Menubar` open beside their trigger, as in Radix.
- `DropdownMenu`, `ContextMenu` and `Menubar` take `dir` again. It sets `dir` on
  every popup of the menu, so a submenu opens on the left and ArrowLeft opens it
  in `"rtl"`, and the text inside follows. On `Menubar` it also sets `dir` on
  the bar, so ArrowLeft and ArrowRight move between triggers the mirrored way.
  A `dir` on a `*Content` wins over the root's. Without `dir`, a menu follows
  the direction of the page, as ui-sdk does.
- `deferPointerDownOutside` is accepted on `Dialog`, `AlertDialog`, `Sheet` and
  `Drawer` content and changes nothing. The Radix of 0.3.0 (dismissable layer
  1.1.11) never read it; the prop came in 1.2.1. That layer closed a dialog on
  a mouse press outside as it started, and on the click for a touch press, and
  a dialog here does the same whatever value you pass (see the note below). On
  `Popover` content and `NavigationMenuContent` it is accepted and changes
  nothing too.
- A close button's `value` (`DialogClose`, `SheetClose`, `DrawerClose`,
  `AlertDialogAction`, `AlertDialogCancel`) is written to the button again, as
  a string: a number becomes its text, a list of strings joins with commas.
- The button parts take `value`, `defaultValue`, `onChange` and `onSelect` as an
  HTML button does, as Radix let them: the triggers of `Dialog`, `Sheet`,
  `Drawer`, `AlertDialog`, `Popover`, `Tooltip`, `Collapsible` and
  `NavigationMenu`, the five close parts above, and the `HoverCardTrigger` and
  `ContextMenuTrigger` (these two without `value`). `onChange` and `onSelect`
  hear an event from an `asChild` child. `DropdownMenuTrigger`,
  `MenubarTrigger` and `SelectTrigger` list them in their types with the
  button's own types. A `NavigationMenuTrigger`'s `value` is the button's
  attribute only: the item it opens is the `NavigationMenuItem` it sits in.
- A press outside a `Dialog`, `Sheet`, `Drawer`, `Popover`, `Select`,
  `DropdownMenu` or `HoverCard` closes it as Radix did: a mouse press closes
  it as it starts, on pointer down, and a touch press closes it on its click
  (not when the finger lands, so a scroll that starts outside keeps it open).
  `onPointerDownOutside` gets the pointer down in `detail.originalEvent`, for a
  touch press too (the one from when the finger landed, though the popup closes
  on the click), and `preventDefault()` there keeps the popup open. A
  Ctrl+left-click outside a `Dialog`, `Sheet` or `Drawer` keeps it open, as in
  Radix; a right-click never closed one. A press outside one of them with any
  button other than the primary one (middle, back, forward) does not close it
  here, where Radix closed it on every button but the right one: ui-sdk's modal
  layer reacts to the left button only, and this release does not fork it.
- ui-sdk ends a mouse press outside a `Dialog`, `Sheet` or `Drawer` on its
  release. To close the dialog as the press starts, as Radix did, the dialog
  sends that release itself, at once. The release goes to the page's root
  element and does not bubble, so only `window` and `document` listeners in the
  capture phase see it (an extra `pointerup` before the press reaches the
  page), and so does a listener on the `<html>` element itself, in the target
  phase; the other elements and the React handlers of the page do not. Radix sent
  nothing. A browser without `PointerEvent` sends none, and the dialog closes
  on the real release.
- `Tooltip`: pressing the trigger closes the tooltip on click, not pointer
  down, so a custom `TooltipTrigger asChild` child must pass `onClick` on to
  its element. A closed tooltip is not in the page, as with Radix, so a text or
  role query finds nothing until it opens. `TooltipContent` leaves the page when
  its exit animation ends, at once when nothing animates. `forceMount` keeps
  it in the page, hidden, while the tooltip is closed.
- `CompletionDialog` sets `aria-modal="true"` when modal, closes on a click
  outside (a press that starts inside and ends outside keeps it open), and in
  non-modal mode hands focus back to the opener only when nothing else took it.
- `Command` ranks results with cmdk's score and orders the list as cmdk 1.1.1
  does: the items of a group are ranked among themselves, the groups stay in the
  order you wrote them, and the items outside a group come after the groups. A
  disabled item stays in front of the ranked items of its list or group. An item
  that `forceMount` keeps, alone or through its group, ranks as if it scored
  `0`: it goes after the scored items, and the items of a `forceMount` group
  keep their order. With `shouldFilter={false}` or an empty search, items and
  groups stay in the order you render them, as in cmdk. Clearing a search puts
  that order back (cmdk left the last ranking in place).
- `Command`: an item a search filters out leaves the document, as in cmdk, and
  comes back in its written place when the search clears. A group none of whose
  items is left stays in the document with `hidden`, as in cmdk. An empty
  search matches every item, and a custom `filter` is not called for it, as in
  cmdk.
- `Command` differences that stay:
  - A `CommandGroup` with `forceMount` and no items is hidden. cmdk showed its
    heading. Give the group an item, or `forceMount` that item.
  - `CommandGroup value` only sets `data-value`. It does not name the group for
    the search or the highlight.
  - Two items with the same `value`, or the same text when they have no
    `value`, are two items. Each has its own highlight, and Enter runs the one
    highlighted. In cmdk they shared one identity: both looked selected and
    Enter ran the first. `value` and `defaultValue` on `Command` that name such
    a value or text highlight the first of them in written order. While `value`
    is controlled, the highlight stays on that first one, since moving to
    another reports the same value back.
  - The `[cmdk-list-sizer]` element and the `--cmdk-list-height` variable are
    gone, since the list does not measure itself. Size `[cmdk-list]` with its
    own `height` or `max-height`.
  - While a search is active, `Command` does not follow a change of the
    written order. An item you add then counts as last, and items you reorder
    keep their earlier order, also when the search clears. With no search, both
    changes are followed.
  - Items with equal scores keep the order you wrote. cmdk 1.1.1 keeps the order
    the page has, so after an earlier search a tie stays where that search put
    it.
  - An item that a search filters out and then lets back in goes last in cmdk
    1.1.1, whatever its score. `Command` scores it again and ranks it by that
    score. With Calendar, Search emoji, Calculator (offline), Profile, Settings,
    Keyboard shortcuts and Toggle theme, typing `c` and then `tt` puts Toggle
    theme, the best match for `tt`, last in cmdk and first in `Command`.
  - `onValueChange` on `Command` reports every move of the highlight, also
    while `value` is not controlled, and once when `defaultValue` names an item.
    In cmdk 1.1.1 it ran only while `value` was controlled.
  - `CommandSeparator` keeps `role="separator"` and `cmdk-separator`, and adds
    `aria-hidden="true"`. A separator is not allowed among the children of a
    listbox, and axe fails `aria-required-children` (critical) on it, so it is
    out of the accessibility tree. Testing Library's `getByRole("separator")`
    needs `{ hidden: true }`; `[role=separator]` selectors and styles still
    match. Pass `aria-hidden={false}` to get cmdk's markup back, and accept the
    axe finding.
  - `CommandInput defaultValue` is accepted and ignored, as in cmdk 1.1.1: the
    field starts empty. Pass `value` with `onValueChange` to start with text.
  - Only items and groups are ranked. A node between them, such as
    `<CommandSeparator alwaysRender />`, ends up behind the ranked nodes in
    `Command`, and in front of them in cmdk 1.1.1, when a loose item is written
    before a group: a search that matches both turns `[item, separator, group]`
    into `[group, item, separator]` in `Command` and `[separator, group, item]`
    in cmdk. With the group written first, both keep `[group, separator, item]`.
- `Command`, Escape: in a dialog (`CommandDialog`, `Combobox`, `ModelSelector`,
  `SearchDialog`, `MultiSelect` or your own `role="dialog"` or
  `role="alertdialog"`), one Escape goes to the dialog and closes it, with text
  typed or not, and `onOpenChange(false)` runs once. The dialog gets a fresh Escape keydown on the document, not the
  one from the input: its target is the document and it carries no modifier
  key. A dialog `onEscapeKeyDown` that calls `preventDefault` keeps the dialog
  open and keeps the typed text. Outside a dialog, Escape clears the typed
  text, as ui-sdk does.
- `Select`: the closed trigger shows the chosen item's own children (icon and
  name). For an item that a component of your own renders, the trigger shows
  those children once the list has opened at least once; before that it shows
  the item's text. `SelectItem textValue` feeds typeahead only, as in Radix,
  and does not change the trigger. `SelectContent` accepts `onCloseAutoFocus`
  and ignores it: ui-sdk's select has no prop for where focus goes on close.
  `SelectTrigger asChild` and `SelectItem asChild` keep the chevron and the
  check inside your element. `Select` takes `dir` again: `SelectContent` carries
  it as the `dir` attribute of the list, and the text inside follows. A `dir` on
  `SelectContent` wins over the one on `Select`. Without `dir`, the list follows
  the direction of the page.
- `onEscapeKeyDown`, `onPointerDownOutside`, `onFocusOutside` and
  `onInteractOutside` get the DOM event (with `detail.originalEvent` on the
  outside ones, as in Radix), and `onFocusOutside` is now accepted on `Dialog`,
  `AlertDialog`, `Sheet` and `Drawer` content too. Focus that lands outside a
  dialog runs it, and `onInteractOutside` where the dialog has one, and leaves
  the dialog open, as in Radix.

## 6. Breaking changes

These components were rebuilt on ui-sdk and no longer match the library they
replace:

- **`Calendar`, `RangeCalendar`, `DatePicker`, `DateRangePicker`** are built
  on ui-sdk's calendar instead of `react-day-picker`. These still work: `mode`,
  `selected`, `onSelect(selected, triggerDate, modifiers, event)`,
  `defaultMonth`, `month`, `onMonthChange`, `disabled` and `hidden` (every
  matcher form: a date, a list, `{ from, to }`, `{ before }`, `{ after }`,
  `{ dayOfWeek }`, a function, or an array of these), `modifiers`,
  `modifiersClassNames`, `modifiersStyles`, `required`, `min`/`max`,
  `excludeDisabled`, `resetOnSelect` (new in `react-day-picker` 9.14),
  `startMonth`/`endMonth`, `fromMonth`/`toMonth`,
  `fromYear`/`toYear`, `fromDate`/`toDate`, `numberOfMonths`,
  `showOutsideDays` and `initialFocus`. Values stay `Date` objects, and
  `DateRange` has `react-day-picker`'s shape. The caption and navigation props
  work too: `captionLayout` (`"label"`, `"dropdown"`, `"dropdown-months"`,
  `"dropdown-years"`), `reverseYears`, `showWeekNumber`, `ISOWeek`,
  `firstWeekContainsDate`, `hideWeekdays`, `footer`, `hideNavigation`,
  `disableNavigation`, `navLayout`, `pagedNavigation`, `reverseMonths`,
  `onNextClick` and `onPrevClick`. So do the look props:
  `classNames`, `styles`, `labels`, `formatters`, `components` and the `onDay*`
  handlers (`onDayClick`, `onDayFocus`, `onDayBlur`, `onDayKeyDown` and the
  rest), which `DatePicker` takes in `calendarProps`. `onWeekNumberClick` is
  new: in `react-day-picker` it did nothing, here it reports the week number
  and its days.
  - `CalendarProps` is no longer `react-day-picker`'s props. `locale` is a
    language tag string such as `"fr-FR"`, or a date-fns locale object (only
    its `code`, `options.weekStartsOn` and `options.firstWeekContainsDate`
    count).
  - `components` takes `Chevron`, `Day`, `DayButton`, `Footer` and
    `WeekNumber`; the other parts of `react-day-picker` have no counterpart.
    A `DayButton` you draw sits inside the day's cell, which keeps focus and
    takes the press and the keys, so it is `aria-hidden` and out of the tab
    order.
  - `classNames.focused` and `classNames.dropdown_root` (and the same keys of
    `styles`) are accepted and do nothing: no element stands for
    `dropdown_root`, and a day does not know it has focus. The
    `react-day-picker` v8 names (`caption`, `head_cell` and the like) are not
    typed. `classNames.chevron` styles the icon.
  - The `onDay*` handlers run on the day's cell, with `(date, modifiers,
event)`, after the calendar's own handler. As in `react-day-picker`,
    `onDayClick` skips a disabled day, and `onDayClick` alone, with no `mode`,
    makes the days interactive.
  - `labelWeekday` and `formatWeekdayName` get the dates of the month's first
    week.
  - A function in `labels` or `formatters` gets the arguments its name says,
    such as the date and the modifiers for `labelDayButton`, and no longer
    `react-day-picker`'s trailing `options` and `dateLib` arguments. One that
    reads them gets `undefined`.
  - These props are accepted and do nothing: `animate`, `broadcastCalendar`,
    `dateLib`, `noonSafe`, `numerals`, `useAdditionalDayOfYearTokens` and
    `useAdditionalWeekYearTokens`. The days show the digits their `locale`
    gives them (Arabic-Indic for `"ar-EG"`) and the week numbers always show
    Latin digits, so a `numerals` choice has no effect; return other digits
    from `formatters.formatDay` and `formatters.formatWeekNumber`.
  - With a month or year select, only the first of several months shows it, as
    the select turns the first month. With a year select and no bounds, the
    years run from 100 years back to the end of this year, as in
    `react-day-picker`. The month and year selects keep one order, the month
    first, where `react-day-picker` followed the locale's order.
  - A `month` or `defaultMonth` outside the month bounds opens on the nearest
    month inside them, as in `react-day-picker`, with room for all the
    `numberOfMonths` before the last month.
  - With `onWeekNumberClick`, each week number is a button, which is not a Tab
    stop: the calendar keeps one Tab stop, for the days. By key, Home on the
    first day of a week that takes focus moves to its button, Right Arrow or
    End moves back, and Enter or Space presses it. A week whose first day is
    disabled has no key path, since keys step over a disabled day; a press or
    a screen reader still reaches its button.
  - With `disableNavigation`, arrow keys stay on the days of the months shown;
    the days of the neighbouring months that show at the edges are not
    reachable by key.
  - In `onSelect`, `modifiers.outside` is always `false`, and there is no
    `focused` key. The `event` is the native DOM `Event`, not a React event, so
    `e.nativeEvent` and `e.persist()` are gone.
  - When `required` is set, `onSelect` never hears `undefined`, so its first
    argument is a `Date`, a `Date[]` or a `DateRange`, as in
    `react-day-picker`. A controlled range with an end and no start counts as
    empty then, so a press starts a new range, where `react-day-picker` calls
    `onSelect(undefined)`.
  - Days are grid cells, not buttons. A disabled day stays focusable and is
    marked `aria-disabled`.
  - The markup differs. A day's `data-day` is now `data-value`, a day that is
    not selected has `aria-selected="false"` (`react-day-picker` left it off),
    and the `rdp-*`, `day-outside` and `day-range-end` class names are gone.
    Style days with `modifiersClassNames`, or with the `data-selected` and
    `data-range-*` attributes.
  - With a selection and no `defaultMonth`, the calendar opens on the selected
    month (it used to open on today).
  - `min` and `max` count nights in `range` mode, and `excludeDisabled`
    starts a range over from the pressed day when it holds a disabled day, as
    in `react-day-picker`. Pressing a day on a complete range moves its start
    when the day is before the start, and its end when the day is after it
    (`resetOnSelect` starts a new range at that day instead). The first press
    reports both ends (only the start when `min` asks for nights). An open
    range, a start with no end, marks its day `selected` and sets none of the
    `range_start`, `range_middle` and `range_end` modifiers, though its day has
    both the `data-range-start` and the `data-range-end` attributes.
  - `timeZone` also says what day `modifiers.today` is in `onSelect`, as it
    does for the day the calendar marks as today.
  - Without `onSelect`, the calendar keeps its own selection, starting from
    `selected`, as before. With `onSelect`, it shows the `selected` you give.
  - The pickers load the calendar on first open and show a same-size
    placeholder meanwhile.
- **`ResizablePanelGroup`, `ResizablePanel`, `ResizableHandle`** are built on
  ui-sdk's resizable instead of `react-resizable-panels`, and take its props:
  sizes (a number is pixels, a string without a unit is a percentage),
  `defaultLayout`, `onLayoutChange`, `onLayoutChanged`, `groupRef`, `panelRef`,
  `elementRef`, `onResize`, `disabled` on a panel, `disableDoubleClick` and
  `withHandle`. What differs:
  - `collapsedThreshold`, `groupResizeBehavior`, `disableCursor` and
    `resizeTargetMinimumSize` are accepted and ignored, because ui-sdk decides
    them.
  - `resizePreviewMode` on the group and `preview` on a handle are not
    supported, and no longer typed: panels resize as you drag, and ui-sdk has no
    deferred preview. `react-resizable-panels` added both in 4.13, after 0.3.0
    shipped, so only an app that installed 4.13 or later next to 0.3.0 could
    have used them. Remove them.
  - Code written against the 0.4.0 canaries that passes a number as a
    percentage, like `defaultSize={30}`, must pass `"30%"`: a number is pixels
    again.
  - `defaultLayout` is an object keyed by panel id, as in 4.x. An array, which
    the 0.4.0 canaries took, no longer works.
  - `em` is the font size of the panel, read when the panel mounts. Until then
    its font size is unknown, and `em` reads as `rem`. On a server-rendered
    page that covers the server HTML and the hydration render, so a panel in
    `em` can move once the page hydrates. A client-only render reads `em`
    before the browser paints, so nothing moves. 4.6.2 reads it each time it
    lays out, so a later change of the font size does not move the panel here.
  - `vh` and `vw` follow the window. The server does not know the window, so
    on a server-rendered page they read as 0 px in the server HTML and in the
    hydration render, and move to their size after that. A client-only render
    reads the window from the start.
  - `rem` is the font size of the root element. 4.6.2 used the font size of
    `body`.
  - Shift with an arrow key moves a handle by `step` (5%), as in 4.6.2. Set
    `largeStep` to move further. ui-sdk's own default was 10%.
  - An arrow, Home, End or Enter pressed with Ctrl, Alt or Meta does nothing.
    4.6.2 acts on it whatever modifier is down.
  - `onLayoutChange` and `onLayoutChanged` also run once when the group first
    lays out, with `isUserInteraction: false`, as they do in 4.6.2. They run
    again, as in 4.6.2, whenever a panel comes or goes, once the group has laid
    out the new set of panels, so an `onLayoutChange={setLayout}` mirror follows
    a toggled sidebar. A layout the callbacks already got is not sent again, and
    a group with no panels sends nothing. A group that mounts again sends the
    first layout again.
  - A double click on a handle counts as a user interaction in `onLayoutChanged`.
    react-resizable-panels reports it so from 4.24.2, and 4.6.2 does not.
    ui-sdk has no reason of its own for the reset, so `details.reason` is
    `"collapse"` in `onLayoutChange`, as for a collapse.
  - `onResize` on a panel runs when the panel's length changes with its
    percentage, as it does when the window resizes. `inPixels` is the whole
    `offsetWidth` or `offsetHeight` of the panel, as in 4.6.2, so a CSS
    transform does not scale it.
  - `disableDoubleClick` (4.9.0), `collapsedThreshold` (4.13.0),
    `groupResizeBehavior` (4.7.0) and the second argument of `onLayoutChanged`
    (`isUserInteraction` in 4.12.0, `requestedLayout` in 4.14.1) are from later
    4.x versions than the 4.6.2 that 0.3.0 locked. In 4.6.2, `onLayoutChanged`
    takes the layout only.
  - ui-sdk's `layout` and `onLayoutCommit` take and give a `number[]`, in panel
    order.
- **`toast` and `Toaster`** run on ui-sdk's toast instead of `sonner`. The
  calls stay the same: `toast()`, `.success`, `.error`, `.info`, `.warning`,
  `.loading`, `.promise`, `.custom` and `.dismiss`. The differences are
  listed in the "Differences from sonner" table in `toast.mdx`. In short:
  - `toast.promise` returns `{ id, unwrap }`. A `description` function gets
    the error on failure, so its argument is typed `unknown`.
  - Left and right positions are logical (start/end), so they flip in RTL,
    and so does the side a swipe dismisses toward by default.
  - `[data-sonner-*]` selectors no longer match.
  - The stack also expands on keyboard focus.
  - Timers also pause while the window is out of focus. `Toaster` has no prop
    to turn that off.
  - A `hotkey` letter or digit matches `event.code`. Any other key matches the
    character it types, so Alt on macOS can change what `Slash` matches and
    Shift with `Slash` never matches `/`. `Numpad0` to `Numpad9`,
    `NumpadDecimal`, `NumpadDivide`, `NumpadMultiply` and `NumpadSubtract`
    match. Other `Numpad` codes, such as `NumpadAdd` and `NumpadEnter`, never
    do. With toasts in the main region and in one with its own `position`, the
    `hotkey` focuses the one added last.
  - A finger swiping a toast does not pause its timer, so a swipe held for
    longer than the time left lets it close. ui-sdk's React layer gives no
    pause handle. This is touch only: a mouse pauses it by hovering.
  - `toasterId` is not supported. It is a sonner 2 prop, and 0.3.0 used
    sonner 1.7.4.
  - `toast.dismiss()` and the `cancel` button do not call `onDismiss`, as in
    sonner 1.7.4.
  - ui-sdk announces each toast through its own live region
    (`[data-ui-sdk-announcer]`), so while a toast shows its text is in the page
    twice, in the toast and in the region. The region keeps the text after the
    toast closes, until the next announcement replaces it. Scope a text query
    to `[data-slot="toast"]`.
  - A toast that closes within about 200 ms of showing may still be announced
    after it has gone. `toast.promise` announces its loading title, and again
    when the promise settles, and never announces its result.
- **`Carousel`** runs on ui-sdk's carousel instead of Embla. `opts`, `plugins`,
  `setApi` and the whole `CarouselApi` of 0.3.0 work, except for what is listed
  here.
  - `opts` takes `active`, `align`, `breakpoints`, `dragFree`,
    `inViewThreshold`, `loop`, `skipSnaps`, `slidesToScroll`, `startIndex`,
    `watchDrag`, `watchFocus`, `watchResize` and `watchSlides`. A breakpoint
    applies while its media query matches, and follows it. A change of `opts`
    runs `reInit`, as it did. Whichever of `opts` and `reInit(options)` came
    last wins for an option they both set, and what `reInit` set for other
    options stays. `breakpoints` merge query by query, in `reInit` and in a
    plugin's `mergeOptions`.
  - `active: false` and `watchDrag: false` turn swiping off, and the buttons
    and keys keep working. `active: false` did more in Embla: it switched the
    carousel off, so slides could lay out as a grid. ui-sdk cannot do that.
  - `axis` does nothing: `orientation` sets the axis, as in 0.3.0.
    `containScroll`, `direction`, `dragThreshold` and `duration` are accepted
    and change nothing: ui-sdk contains the scroll itself, the browser follows
    CSS `dir`, and ui-sdk times its own motion.
  - `container`, `slides` and the function forms of `align`, `watchDrag` and
    the `watch*` options are not taken. Pass a value.
  - `CarouselApi` has every Embla member but `internalEngine`:
    `canScrollNext`, `canScrollPrev`, `containerNode`, `destroy`, `emit`,
    `off`, `on`, `plugins`, `previousScrollSnap`, `reInit`, `rootNode`,
    `scrollNext`, `scrollPrev`, `scrollProgress`, `scrollSnapList`,
    `scrollTo`, `selectedScrollSnap`, `slideNodes`, `slidesInView` and
    `slidesNotInView`. The `jump` flag of `scrollTo`, `scrollNext` and
    `scrollPrev` is accepted and changes nothing: ui-sdk animates every move,
    and jumps when the user prefers reduced motion.
  - `scrollSnapList()` has one entry per page, spaced evenly from 0 to 1.
    Embla's entries sat where each snap was, so they were uneven when slides
    differed in width or the scroll was contained. Use its length for the page
    count, and `scrollProgress()` for the position.
  - `on` and `off` take all 13 events: `init`, `pointerDown`, `pointerUp`,
    `slidesChanged`, `slidesInView`, `scroll`, `select`, `settle`, `destroy`,
    `reInit`, `resize`, `slideFocusStart` and `slideFocus`. The listener gets
    `(api, event)`. `resize` and `slidesChanged` do not also run `reInit`;
    `reInit` runs when the page count or the options change. `slideFocus`
    reports a slide that took focus, and the browser brings it into view.
  - `init` runs on the task after `setApi`, as it did in Embla, so a listener
    added in `setApi` hears it. A listener that joins later, such as an effect
    that waits for the api, hears it once, on a microtask, however often it
    joins (Embla does not replay it). A plugin's own `init` still runs before
    `setApi`.
  - `reInit(options, plugins)` merges the options into the ones in force and
    swaps the plugins, as before. It runs the `reInit` event once, after the
    slides are laid out again, however many changes it made. `destroy()`
    clears the listeners and the plugins and turns swiping off, and `reInit()`
    brings them back. The Previous and Next buttons and the keys keep working
    after `destroy()`.
  - `plugins` takes the Embla plugin shape: `{ name, options, init, destroy }`.
    `init` gets the api and an options handler (`mergeOptions`,
    `optionsAtMedia`, `optionsMediaQueries`), and a plugin sets up before
    `setApi`. A
    plugin that comes back equal is kept, and a changed one is swapped. The
    official Embla plugins, such as Autoplay, call `internalEngine()`, which
    ui-sdk does not have, so they cannot run, and their types do not fit.
    ui-sdk's carousel can rotate, but this component does not expose it yet.
    If you pass `Autoplay` in `plugins` (TS2322), remove it and the
    `embla-carousel-autoplay` dependency: 0.4.0 has no auto-advance. Until it
    does, keep the api that `setApi` hands you in state, call `api.scrollNext()`
    from a timer in an effect that lists `api` in its dependencies, and clear
    the timer in the effect's cleanup. Without `loop`, `api.canScrollNext()` is
    false on the last slide; call `api.scrollTo(0)` there to wrap.
  - `setApi` is called once the slides are measured. A carousel with no slides
    yet gets its api on the next task, with an empty `scrollSnapList()`, and
    `reInit` runs when the slides arrive.
  - A vertical carousel pages with ArrowLeft and ArrowRight as well as ArrowUp
    and ArrowDown, while the viewport has focus. A key with Alt, Ctrl, Meta or
    Shift, or one another handler already took, is left alone.
  - Item spacing uses logical classes (`pe-*`/`-me-*` instead of
    `pl-*`/`-ml-*`).
  - Previous and Next stay focusable and use `aria-disabled` at the ends.
  - The viewport is focusable, and the arrow keys act on it.
- **`InputOTP`** runs on ui-sdk's one-time-code input instead of `input-otp`,
  as a single labelled field. Its parts and props stay the same, including
  `render`, `placeholder`, `pasteTransformer`, `pushPasswordManagerStrategy`,
  `noScriptCSSFallback`, `nonce` and every attribute of an input. What differs:
  - `className` styles the wrapper, like `containerClassName`, not the input
    (which is invisible).
  - Handlers such as `onFocus`, `onKeyDown`, `onPaste` and `onSelect` run when
    the event bubbles up from the input, so `event.target` is the input and
    `event.currentTarget` is the wrapper.
  - A `pattern` string is tested against the whole code, as before. A `RegExp`
    is tested against each character, where `input-otp` tested the whole code,
    and `"digits"`, `"letters"` and `"alphanumeric"` are new. A keyword or
    `RegExp` lets ui-sdk pick the keyboard, where `input-otp` always showed the
    numeric one.
  - `type`, `min`, `size` and the other input attributes, and `data-*` and
    `aria-*` attributes, are put on the input after the first render, so server
    HTML does not have them. `inputMode` is the exception when it is `"text"`,
    `"none"`, `"tel"`, `"numeric"` or `"decimal"`: the server HTML has it, and
    the numeric keyboard is the default, as before. `"email"`, `"url"` and
    `"search"` come after the first render.
  - `formAction` is a URL string. A function (a React 19 action) was put on the
    input by `input-otp`; here it is not supported, so use the form's `action`.
  - `defaultValue` is typed as a string only. 0.3.0 also typed a number or a
    list of strings, but `input-otp` read only a string and left the field empty
    for anything else, so no working code changes: pass the code as a string.
  - `style` goes to the wrapper, like `className`, not to the input.
  - On a paste, ui-sdk drops spaces and hyphens ("123-456" is "123456"), and a
    pasted code as long as the field replaces what was there, even a full
    code. A `pasteTransformer` result is pasted the same way.
  - `onPaste` and `onKeyDown` run after ui-sdk's listeners on the input, so
    `preventDefault()` there no longer cancels the paste or the key. Call
    `preventDefault()` and `stopPropagation()` in `onPasteCapture` or
    `onKeyDownCapture` instead.
  - With a `pasteTransformer`, the paste no longer reaches the `onPaste` of an
    element around `InputOTP`, and the `onPasteCapture` of that element runs
    twice: once for the paste and once for the transformed text, which is handed
    to ui-sdk as a second paste event. The `onPaste` and `onPasteCapture` you
    give `InputOTP` itself run once.
  - The `experimental-no-flickering` entry point of `input-otp` is not
    exported.
  - `render`'s `isHovering` is true while the pointer is over the wrapper.
  - The `<noscript>` fallback sits inside the wrapper and aims at ui-sdk's
    input, `[data-slot="otp-input-control"]`.
  - `pushPasswordManagerStrategy` accepts `"increase-width"` and `"none"`.
    ui-sdk looks for three password-manager badges, `input-otp` for four.
  - `OTPInputContext` and the `REGEXP_ONLY_*` constants were never exported by
    `@vllnt/ui`; 0.3.0 apps took them from `input-otp`. The constants are plain
    strings, so import them from `input-otp` (install it yourself) or use a
    `pattern` keyword such as `"digits"`. The context is empty here, because
    `InputOTP` no longer renders `input-otp`: read the slots from `render`
    (`slots`, `isFocused`, `isHovering`) or use `InputOTPSlot`.
- **`cn`** merges conflicting classes from the groups the library itself uses
  (spacing, sizing, colours, borders, typography, layout and so on). Classes
  from other groups now stay side by side instead of replacing each other. For
  example, `cn("columns-xs", "columns-sm")` returned `columns-sm` in 0.3.0 and
  returns both classes now. Classes that stock `twMerge` never merged, such as
  `columns-2` and `columns-3`, are unchanged. If you relied on the merge, use
  your own `twMerge`.
- **`DataTable`**'s filter uses a native `<select>`, styled like our inputs.

## 7. Rename deprecated names

| 0.3.0                             | 0.4.0                               | Removed in |
| --------------------------------- | ----------------------------------- | ---------- |
| `JarvisDock`, `JarvisDock*` types | `CommandDock`, `CommandDock*` types | 0.6.0      |
| `data-jarvis-*` selectors         | `data-command-*`                    | 0.4.0      |
| `/r/jarvis-dock.json`             | `/r/command-dock.json`              | 0.6.0      |
| `tone="warn"` / `severity="warn"` | `"warning"`                         | next major |

## 8. Review accessibility behaviour you may rely on

These are fixes, but tests or styles that assumed the old behaviour need an
update:

- `Drawer` moves focus into its content on open (`autoFocus={false}` restores
  the 0.3.0 behaviour).
- `CompletionDialog` traps focus, closes on Escape and returns focus to its
  opener; its shortcuts work only while focus is inside it.
- `Marquee` and `TickerTape` show a pause button (`pauseControl={false}` hides
  it).
- `Pagination` renders a `nav` of links with `aria-current="page"` (no button
  inside a link).
- Under `prefers-reduced-motion`, library components stop decorative
  animation; loaders marked `data-motion="essential"` keep spinning, slower.
- `TabsContent` is a tab stop only when it holds nothing focusable, and the
  `ScrollArea` viewport only while it scrolls.
