---
name: vllnt-ui
description: |
  How to consume and build with @vllnt/ui (VLLNT UI) and follow the VLLNT design
  system. Use when:
  (1) installing, importing, or theming @vllnt/ui in a React/Next.js app
  (2) choosing the right component for a UI need
  (3) writing styles that must obey the design tokens (color, type, spacing, motion)
  (4) authoring or editing a component inside the vllnt/ui monorepo
  Triggers: "@vllnt/ui", "vllnt ui", "vllnt design system", "design tokens",
  "which component", "tailwind preset", "shadcn registry", "use client".
allowed-tools:
  - Read
  - Glob
  - Grep
  - Bash(pnpm:*)
  - Bash(git diff:*)
  - WebFetch
---

# VLLNT UI — usage + design system

`@vllnt/ui` (brand name **VLLNT UI**, always two words) is a React component
library: 300+ accessible components built on **ui-sdk** (Vercel) behaviors and
**Tailwind CSS**, with variants from a built-in `cva` helper (no extra
dependency). Shipped on public npm
and as a shadcn-compatible registry at `https://ui.vllnt.com/r`.

- Docs: https://ui.vllnt.com · Storybook: https://storybook.vllnt.com
- npm: https://www.npmjs.com/package/@vllnt/ui
- Machine docs: https://ui.vllnt.com/llms.txt / https://ui.vllnt.com/llms-full.txt

The **design system is canonical in `DESIGN.md`**. Every UI suggestion must obey
it. This skill is a **table of contents**: it keeps the stable design rules
inline and points to live sources for anything that changes (the component set).

---

## Live references (canonical — fetch on demand)

The component set changes; the design rules don't. Hardcoded lists go stale —
**fetch these with WebFetch** when you need current truth:

| Need | URL | Form |
|------|-----|------|
| Full component list / TOC | `https://ui.vllnt.com/r/registry.json` | JSON — `items[]` with `name`, `title`, `description` |
| Browse a component (props, demos) | `https://ui.vllnt.com/components` · `…/components/{slug}` | HTML |
| Install one component | `https://ui.vllnt.com/r/{name}.json` | JSON (shadcn) |
| Design system (canonical) | `https://ui.vllnt.com/DESIGN.md` | Markdown (raw) |
| AI orientation (short) | `https://ui.vllnt.com/llms.txt` | text |
| AI deep reference (full) | `https://ui.vllnt.com/llms-full.txt` | text |

Rules:
- "What components exist?" / "is there an X component?" → fetch `/r/registry.json`
  and read `items[].name`. **Do not answer the component list from memory.**
- Need exact props / a11y map / examples → fetch the component page or its `.tsx`.
- Need a design decision not covered below → fetch `https://ui.vllnt.com/DESIGN.md`.
- For human-readable browsing use `https://ui.vllnt.com/design`. If `/DESIGN.md` is
  unreachable, read the files of the installed version instead (they match the
  code you run): `node_modules/@vllnt/ui/themes/default.css` for the token values,
  `styles.css`, `README.md`, and `llms.txt` with one page per component under
  `docs/components/`.

---

## When to use

| Situation | Do |
|-----------|-----|
| Adding @vllnt/ui to an app | Install + setup (below) |
| Building a screen | Pick component via the selection table, compose with variant props |
| Styling anything | Use semantic tokens only — never raw colors. See **Banned** |
| Editing a component in this repo | Read **Authoring in the monorepo** first |

---

## Install & setup (consumer app)

```bash
pnpm add @vllnt/ui
# peers (required):
pnpm add react react-dom tailwindcss next-themes
# optional peer, but the root entry imports next/link, next/image and
# next/navigation, so install it unless your bundler aliases them:
pnpm add next
```

Peer ranges: `react >=19.0.0`, `react-dom >=19.0.0`, `tailwindcss ^3.4.0`,
`next-themes >=0.4.0`, `next >=15.0.0` (optional).

**1. Tailwind preset** — pulls in theme colors, animations,
class-based dark mode (`darkMode: ["class"]`) and the `tailwindcss-animate`
utilities (built in, no extra package):

```ts
// tailwind.config.ts
import uiPreset from "@vllnt/ui/tailwind-preset";

export default {
  presets: [uiPreset],
  // Tailwind 3 ignores a preset's `content` once you set your own: list your
  // source, then spread the preset's `content` (the package's compiled
  // components, wherever they are installed).
  content: ["./src/**/*.{ts,tsx}", ...uiPreset.content],
};
```

**2. Import styles once** (app entry / root layout):

```ts
import "@vllnt/ui/styles.css"; // Tailwind base + theme variables + safe-area utils
```

Use `@vllnt/ui/themes/default.css` instead if you want **only** the CSS
variables without the Tailwind base layer.

**3. Use components:**

```tsx
import { Button, Card, Badge, cn } from "@vllnt/ui";

export function Example() {
  return (
    <Card className="p-6">
      <Badge variant="secondary">New</Badge>
      <Button variant="default" size="lg">Save changes</Button>
    </Card>
  );
}
```

In Next.js App Router server components, import by subpath so the route ships
only that component's client JS: `import { Button } from "@vllnt/ui/button"`,
`import { cn } from "@vllnt/ui/utils"`. The subpath is the component's
directory name and exports the same names as the root.

### Export surface

| Import path | What |
|-------------|------|
| `@vllnt/ui` | All components, hooks, types, and the `cn()` and `cx()` utilities |
| `@vllnt/ui/<component>` | One component directory (for example `@vllnt/ui/button`), the same names the root exports from it |
| `@vllnt/ui/utils` | `cn()`, `cx()` |
| `@vllnt/ui/theme-cookie` | `themeCookieScript`, `themeCookieString`: the theme cookie script and writer for a page with no React (imports no React) |
| `@vllnt/ui/tailwind-preset` | Tailwind preset config |
| `@vllnt/ui/styles.css` | Tailwind base + theme variables + utilities |
| `@vllnt/ui/flow-diagram.css` | The `@xyflow/react` styles `FlowDiagram` needs; import it next to `styles.css`, only in an app that renders `FlowDiagram` |
| `@vllnt/ui/themes/default.css` | Theme CSS variables only |
| `@vllnt/ui/themes/presets.css` | Built-in color presets, applied via `data-theme` |
| `@vllnt/ui/themes/products.css` | Product themes `maia` and `paas` (generated), applied via `data-theme` |

`cn()` joins class values and merges Tailwind classes via `tailwind-merge` — use it to combine
a component's `className` with conditional classes (last class wins on conflict).
`cx()` joins classes without `tailwind-merge` and keeps every class. `UnstyledButton` and
`PlainSeparator` use it, so they add no `tailwind-merge` of their own.
`UnstyledToggleGroup` and `UnstyledToggleGroupItem` (`@vllnt/ui/toggle-group`)
are `ToggleGroup` with no classes, `tailwind-merge` or variant helpers.
Import them from a `"use client"` module: a server-component import of
`@vllnt/ui/toggle-group` also brings `ToggleGroup`.

### Theming / dark mode

Colors are **OKLCH channel variables** (`L C H`, read as `oklch(var(--name) / <alpha>)`). Override after importing styles. Dark mode is
class-based — put `class="dark"` on `<html>`/`<body>` (or drive it with
`next-themes`):

```css
:root      { --background: 1 0 0; --foreground: 0 0 0; /* … */ }
.dark      { --background: 0 0 0; --foreground: 1 0 0;  /* … */ }
```

Product themes: import `@vllnt/ui/themes/products.css` after the styles, then set
`data-theme="maia"` or `data-theme="paas"` on `<html>`; keep `class="dark"` for dark
mode (`<html data-theme="maia" class="dark">`). The default theme is the vllnt theme:
you get it with no `data-theme`. `maia` overrides nothing, so it renders the same; keep
or drop the attribute. `paas` keeps the core neutrals with its own mono font stack.
Don't add product-specific color roles: use the core ones.
In `@vllnt/ui-core`, `productThemes` holds the same themes as native values, and
`tamaguiTokens` is the input for Tamagui's `createTokens` and `tamaguiThemes` the
`themes` input for `createTamagui({ themes })` (plain objects, no Tamagui dependency).
A theme cannot set `text-transform`: add `uppercase` where a Label is set in capitals.
The theme switcher and `useThemePreset` do not know the product themes yet.

To share the theme between apps of one site, pass `themeCookie={{ domain: ".example.com", name: "site-theme" }}`
to `SiteShell`, `SiteFrame` or `SiteThemeProvider` in every app. The consumer picks the name and the
domain; the package has no default. The cookie is written when the visitor changes the theme, never
on a plain visit. `SiteShellStatic` takes `themeCookie={{ name }}` and only reads it. Without the
prop, the theme stays in the `localStorage` of each app.

---

## Component selection guide

Pick by intent, not by looks (from `DESIGN.md` §10):

| Need | Component |
|------|-----------|
| Inline action | `Button` |
| Binary choice | `Switch` |
| One of N | `Select` (≤8) or `Combobox` (>8 / searchable) |
| Many of N | `MultiSelect` |
| Free text | `Input` (1 line) / `Textarea` |
| Confirm destructive | `AlertDialog` |
| Confirm informational | `Dialog` |
| Side panel | `Sheet` |
| Hover help (≤80 chars) | `Tooltip` |
| Stepper / wizard | `Stepper` |
| Tabular data | `DataTable` |
| Hierarchical data | `TreeView` |
| Status chip | `Badge` |
| Transient notification | `Toast` |
| Persistent notification | `Banner` |
| Empty state | `EmptyState` |

This table is the **common picks**, not the full set — fetch
`https://ui.vllnt.com/r/registry.json` (`items[].name`) for everything. Families:
Primitives, Layout, Forms, Feedback, Navigation, Data/Charts, AI, Financial,
Ops/Status, Billing & Plans, Animation, Content, Tutorial/Educational, App Shell.

### Variant API pattern

Components expose variants as props (built with the in-house `cva` helper) plus an
escape-hatch `className`.
`asChild` renders the child element instead of the default tag (a ui-sdk `render` element under the hood).

```tsx
// Button: variant ∈ default|destructive|outline|secondary|ghost|link|unstyled
//         size    ∈ default|sm|lg|icon|icon-lg
<Button variant="outline" size="sm">Cancel</Button>

// asChild — render as a link, keep button styling:
<Button asChild><a href="/docs">Docs</a></Button>
```

Prefer variant/size props over hand-rolled classes. Add `className` only for
layout (margins, width), and let `cn()` resolve conflicts.

---

## Design tokens (must obey)

| Axis | Rule |
|------|------|
| Color | Semantic tokens only: `bg-background`, `text-foreground`, `bg-muted`, `text-muted-foreground`, `border-border`, `ring-ring`, `bg-accent`, `bg-destructive`. Status: `bg-success` / `bg-warning` / `bg-info` (text on them: `text-*-foreground`; as text: `text-success` etc.); diffs: `bg-diff-added` / `bg-diff-removed`. WCAG AA contrast (≥4.5:1 body, ≥3:1 large/non-text). |
| Type | Headings use the heading weight (`font-medium`, 500); `Display` is 600 (`font-semibold`) — **never** `font-bold`. Body 400. Mono via `font-mono` (the whole core scale is one JetBrains Mono family). Tabular nums for data: `tabular-nums`. |
| Spacing | 4-pt scale → Tailwind `1/2/3/4/5/6/8/10/12/16`. Never arbitrary `gap-[7px]`. One axis: `gap-x-N` / `gap-y-N`. |
| Radius | Surfaces (cards, popovers, dialogs, panels) 6px: `rounded-lg` (or `rounded-xl`); controls (buttons, inputs) 4px: `rounded-md`; `rounded-full` pills/avatars. |
| Elevation | Flat by default: `border` + `bg-card` (or `bg-popover`), no shadow. Every `shadow-*` class reads a theme token that is empty in the default theme. No colored/glow shadows. Glass is opt-in (`data-glass="on"`). |
| Motion | <200ms, `ease-out`, translate <8px / scale ±2%. No bounce easings. Respect `prefers-reduced-motion`. |
| Icons | `lucide-react` only, 16px (`h-4 w-4`), `currentColor`, `gap-2` from text. |

### Banned (BLOCKING — never emit)

| Pattern | Why | Use instead |
|---------|-----|-------------|
| `bg-black` / `bg-white` / `text-white` / `#000` bg | Breaks dark mode | `bg-background` / `bg-foreground` / `text-foreground` |
| Tailwind palette literals (`bg-zinc-500`, `text-gray-400`) | Bypasses tokens | A semantic token |
| `font-bold` on display headings | Crushes letterforms | `font-medium` (`font-semibold` for `Display`) |
| `<div onClick>` | Loses keyboard + a11y | `Button` |
| Bounce easings | Visual noise | `ease-out` / `ease-in-out` |
| `Submit` / `OK` / `Click here` labels | Doesn't name the action | The verb: "Save changes", "Send invite" |
| Tooltip on a `disabled` button | Browser swallows events | Wrap in `<span aria-disabled>` |
| Modal on modal | — | Restructure the flow |
| `eslint-disable` to pass a rule | Hides the real issue | Fix the root cause |

### Accessibility (WCAG AA minimum)

Keyboard-reachable interactions; visible focus ring (`--ring`, never bare
`outline-none`); inputs labelled (`<label>`/`aria-label`); live regions for async
state (`aria-live="polite"` toasts, `assertive` errors); color is never the only
signal — pair with icon/text.

### Copy / voice

Sentence case. Name the action on buttons. Errors state what happened + what to
do. Empty states explain why empty + the unblock. `…` glyph, not `...`. No emoji
in shipped UI.

---

## shadcn registry (copy a single component)

```bash
pnpm dlx shadcn@latest add https://ui.vllnt.com/r/{component}.json
```

Add `@vllnt/ui/tailwind-preset` to `presets` and import `@vllnt/ui/styles.css` once at the app entry because both are needed for touch and spatial hit targets. Include the copied component directories from `components.json` in Tailwind `content`. Keep using the design tokens when customizing the copied files.

---

## Authoring in the vllnt/ui monorepo

Only when editing inside this repo (not for app consumers).

- **`"use client";` first line** whenever a component file imports *any* React
  hook — including `useMemo`, `useId`, `useSyncExternalStore`. Validate with
  `pnpm -F @vllnt/ui check:use-client`.
- **Barrel exports are sort-ordered.** After adding an export to
  `packages/ui/src/components/index.ts`, grep to confirm it landed, then run the
  **full** package lint — changed-file-only lint misses the sort rule and CI
  fails: `pnpm -F @vllnt/ui lint`.
- **Component file layout:** `{level}/{name}/{name}.tsx` (+ `.test.tsx`,
  `.stories.tsx`), where `{level}` is the Atomic Design level — `atoms`,
  `molecules`, `organisms` or `templates`; a component imports only lower
  levels (organisms may import organisms). Validate with `pnpm check:atomic`.
  Define variants with `cva` from `lib/variants`, expose `VariantProps`, merge with `cn`, take
  `ref` as a prop (React 19, no `forwardRef`), support `asChild` where a wrapper element makes sense.
- **Tokens, not literals** — the design rules above are enforced in review.
- **Don't hand-edit generated files** (`apps/registry/lib/component-metadata.json`,
  `dist/`). Regenerate via the documented script.
- **Workspace gates green at HEAD before ship:**
  `pnpm -F @vllnt/ui lint && pnpm -F @vllnt/ui exec tsc --noEmit --project tsconfig.build.json && pnpm build && pnpm test:once`.

---

## Sources of truth

Live URLs → see **Live references** at the top. Repo-local files (when working
inside the monorepo):

| For | Read |
|-----|------|
| Design rules (canonical) | `DESIGN.md` |
| Setup, theming, full component tables | `packages/ui/README.md` |
| Agent conventions / PR rules | `AGENTS.md`, `docs/agents/` |
| Exact component API | the component's `.tsx` source |
