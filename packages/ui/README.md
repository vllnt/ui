# @vllnt/ui

React components built on [ui-sdk](https://ui-sdk.dev) behaviors and Tailwind CSS. For humans and AI agents.

See [CHANGELOG.md](./CHANGELOG.md) for release history and [MIGRATION.md](./MIGRATION.md) to upgrade from 0.5.0, 0.4.0 or 0.3.0.

## For AI agents

An agent can read this library as text and JSON, without scraping pages. The site is <https://ui.vllnt.com>.

The installed package carries the docs for its own version. Start at `node_modules/@vllnt/ui/docs/llms.txt`: the shared conventions (install, imports and subpaths, theming, `cn`), then one Markdown page per component in `docs/components/<name>.md`, named after its subpath `@vllnt/ui/<name>` (import, props, variants, states, an example). The agent skill is in `skills/vllnt-ui/SKILL.md`. The site below always describes the latest release.

| URL | Returns |
| --- | --- |
| `https://ui.vllnt.com/llms.txt` | A short plain-text overview: install steps, docs links, and components grouped by category. |
| `https://ui.vllnt.com/llms-full.txt` | One long text file: guides, the design guide, latest release notes, templates, and a summary of every component. |
| `https://ui.vllnt.com/r/registry.json` | JSON index of every component in the shadcn registry. |
| `https://ui.vllnt.com/r/<name>` | One component as a shadcn registry item, with its source files inline. |
| `https://ui.vllnt.com/r/themes?t=<token>` | A shadcn theme item decoded from a theme token made in the theme editor. |
| `https://ui.vllnt.com/r/design.json` | The design tokens as JSON. |
| `https://ui.vllnt.com/design.txt` | The design guide as plain text. `https://ui.vllnt.com/DESIGN.md` is the same guide as Markdown. |
| `https://ui.vllnt.com/mcp` | An MCP server. It speaks JSON-RPC 2.0 over HTTP POST and has four read-only tools: `search_components`, `get_component`, `list_categories`, `list_platforms`. A GET returns server info. |
| `https://ui.vllnt.com/.well-known/api-catalog` | A catalog of these APIs (RFC 9727 linkset). |

The home page, the design and vision pages, and most docs and component pages also answer in Markdown. Send `Accept: text/markdown` to the same URL. A wildcard `Accept` does not select Markdown; the header must name `text/markdown`.

```bash
curl -H "Accept: text/markdown" https://ui.vllnt.com/components/button
```

More: <https://ui.vllnt.com/docs/agents>.

## Install

```bash
pnpm add @vllnt/ui
```

### Peer Dependencies

Required:

```bash
pnpm add react react-dom tailwindcss next-themes
```

`react` and `react-dom` >= 19.0.0, `tailwindcss` ^3.4.0, `next-themes` >= 0.4.0 (a React-only library; it works outside Next.js).

Next.js (>= 15.0.0) is an optional peer for the Next.js adapter. Components,
the root entry and component subpaths work without `next` installed or alias
stubs. The built-output check follows every published export and permits
`next` imports only through `@vllnt/ui/adapters/next`.

#### Next.js adapter

Install `next` and wrap the app in `NextAdapter` to use Next.js links, images
and App Router navigation:

```tsx
// app/layout.tsx
import { NextAdapter } from "@vllnt/ui/adapters/next";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body><NextAdapter>{children}</NextAdapter></body>
    </html>
  );
}
```

The adapter uses the App Router's search params hook. Keep a Suspense boundary
around it when a route needs one for static rendering.

#### Without Next.js

No provider is required. Links render as `<a>`, images as lazy `<img>` elements,
and navigation uses the browser History API. Path and query hooks start empty
on the server and read the browser URL after hydration. History navigation
updates the URL without fetching router data; use a custom adapter when the
app's router needs to handle it.

For another router, pass its link, image or navigation implementations to
`UIProvider` from `@vllnt/ui`. Each adapter member is optional; omitted members
keep the browser defaults. See [MIGRATION.md](./MIGRATION.md#set-up-the-framework-adapter)
for the adapter contract and migration details.

#### AI SDK adapter

For `@vllnt/ui/adapters/ai-sdk`, install the tested SDK versions, Zod and
stable Core 0.1.0. The adapter imports its public agent types from
`@vllnt/ui-core/agent`.

```bash
pnpm add ai@7.1.1 @ai-sdk/react@4.0.196 zod@4.6.7 @vllnt/ui-core@0.1.0
```

Strict library declaration checking also needs `@types/node` and
`@types/json-schema` for the SDK's declarations. Include `node` in
`compilerOptions.types`.

Create one `Chat` per conversation and pass it to `useChat({ chat })`.
Project the messages returned by the hook and pass the same live `Chat` to
`respondToAISdkApproval`. The helper checks the live messages at submission
time because new approval requests can arrive between renders.

```tsx
import { Chat, useChat } from "@ai-sdk/react";
import {
  projectAISdkMessages,
  respondToAISdkApproval,
} from "@vllnt/ui/adapters/ai-sdk";
import { useState } from "react";

function useAgentChat() {
  const [chat] = useState(() => new Chat({}));
  const { messages, status, error } = useChat({ chat });
  const projection = projectAISdkMessages(messages, {
    streamId: chat.id,
    status,
    ...(error === undefined ? {} : { error }),
  });

  function respond(interruptId: string, action: "approve" | "deny") {
    const approval = projection.approvals.get(interruptId);
    if (approval) return respondToAISdkApproval(chat, approval, { action });
  }

  return { ...projection, respond };
}
```

Keep `streamId` stable for the conversation. Project the merged message when
a continuation reuses its assistant message ID.

Text and reasoning IDs come from their respective ordinals within the message,
for example `message-id:text:0`. Text, reasoning, and standalone sources share
a content namespace and claim IDs in part order. Sources prefer their original
SDK IDs. Each tool invocation has its own call ID across the conversation, even
if the SDK reuses an ID in a later step. Tools use a separate namespace and
prefer their SDK call IDs. On a collision, the adapter uses the first free
suffix (`:2`, `:3`, and so on).

Each approval has its own core interrupt ID. It uses the SDK approval ID when
free and the same suffix rule on collisions. Pass
`approvals.get(interrupt.id)` from the current projection to
`respondToAISdkApproval` to submit approve or deny through
`addToolApprovalResponse`. The SDK updates its local message immediately.
Keep the UI pending until the host confirms the decision with a persisted
`data-agent-approval-ack` part with `{ id, approved, reason? }`. Use the SDK
approval ID for `id`. The adapter accepts these parts only on assistant messages
and only when `isTrustedApprovalAck(messageId, data)` confirms their provenance.
Match the message and payload against the acknowledgement received from the
trusted transport or loaded from authenticated host history. A message role or
a payload shape alone cannot prove provenance. When an SDK approval ID is
reused, persist each acknowledgement after its tool part and before the next
invocation that requests that ID. The first accepted decision for an invocation
settles its interrupt, and repeated acknowledgements in that interval leave it
settled.

`respondToAISdkApproval` submits only when exactly one SDK part with that
approval ID is in `approval-requested` and it belongs to the selected tool.
Show the binding's `ambiguity` or the helper's `ambiguous-approval-id` result to
explain the refusal and identify the waiting tools. While several SDK requests
are waiting, a host acknowledgement for that ID settles none of them. The host
can finish or remove one of the requests to resolve ambiguity. A part with
terminal output no longer counts as waiting. Give each tool call a unique ID.

Standalone sources keep the first entry for each SDK source ID per message.
Duplicate entries are a no-op. Differing content reports
`conflicting-ai-sdk-source` once per distinct conflict.

Live chunk replay and inline citations are not supported yet. Follow
[live chunk replay in #1260](https://github.com/vllnt/ui/issues/1260) and
[inline citations in #1259](https://github.com/vllnt/ui/issues/1259).

#### Bring your own SDK

Install Core with `pnpm add @vllnt/ui-core@0.1.0`. The AI SDK adapter is
optional. A custom transport or another SDK can emit the typed events in
`@vllnt/ui-core/agent` with a stable stream ID and consecutive sequence
numbers starting at 1. Fold them in order and use the snapshot to render your UI.

```ts
import {
  type AgentUiEventV1,
  createAgentUiSnapshot,
  reduceAgentUiEvent,
} from "@vllnt/ui-core/agent";

function snapshotFromEvents(streamId: string, events: Iterable<AgentUiEventV1>) {
  let snapshot = createAgentUiSnapshot(streamId);
  for (const event of events) {
    const result = reduceAgentUiEvent(snapshot, event);
    if (!result.ok) throw new Error(result.error.message);
    snapshot = result.snapshot;
  }
  return snapshot;
}
```

Plain Node ESM import of `@vllnt/ui` is not supported.

## Setup

### 1. Tailwind Preset

The library provides a Tailwind preset that includes all required theme colors, animations, and utilities.

```ts
// tailwind.config.ts
import uiPreset from "@vllnt/ui/tailwind-preset";

export default {
  presets: [uiPreset],
  content: [
    "./src/**/*.{ts,tsx}",
    // Required: Tailwind 3 ignores a preset's `content` once your config sets
    // its own, so spread it in. It names the package's compiled components
    // wherever they are installed (hoisted, linked or nested).
    ...uiPreset.content,
  ],
};
```

The preset ships as ESM and CommonJS, so a CommonJS config (`tailwind.config.js` or `.cjs`) can load it too:

```js
// tailwind.config.cjs
const uiPreset = require("@vllnt/ui/tailwind-preset");

module.exports = {
  presets: [uiPreset],
  content: ["./src/**/*.{ts,tsx}", ...uiPreset.content],
};
```

The preset configures:
- **Colors**: `primary`, `secondary`, `muted`, `accent`, `destructive`, `background`, `foreground`, `card`, `popover`, `border`, `input`, `ring` — all as `oklch(var(--name) / <alpha-value>)` for theming
- **Border radius**: `lg`, `md`, `sm` via `--radius` (0.375rem: 6, 4 and 2 px); `xl`, `2xl` and `3xl` via `--radius-surface` (6 px)
- **Shadows**: every `shadow-*` step reads `--shadow-raised`, `--shadow-overlay` or `--shadow-floating`, which are empty in the default theme (flat: draw an edge with `border`)
- **Animations**: `accordion-down`, `accordion-up`, `shimmer`
- **Font**: `mono` family via `--font-mono` variable
- **Dark mode**: class-based (`darkMode: ["class"]`)
- **Plugin**: an in-house animation plugin with the `tailwindcss-animate` utilities (`animate-in`, `fade-in`, `zoom-in`, `slide-in-from-*`, …), no extra package needed

### 2. Import Styles

```ts
// app/layout.tsx or your main entry
import "@vllnt/ui/styles.css";
```

This imports Tailwind base/components/utilities + default theme variables + safe-area utilities.

An app that renders `FlowDiagram` also imports its stylesheet, once:

```ts
import "@vllnt/ui/flow-diagram.css";
```

If TypeScript reports TS2882 for this import (newer versions check side-effect imports), add `declare module "*.css";` to a `.d.ts` file in your app.

### 3. Use Components

```tsx
import { Button, Card, Badge } from "@vllnt/ui";

export function Example() {
  return (
    <Card>
      <Badge variant="secondary">New</Badge>
      <Button variant="default">Click me</Button>
    </Card>
  );
}
```

## Exports

| Import Path | What |
|-------------|------|
| `@vllnt/ui` | All components, types, and utilities |
| `@vllnt/ui/<component>` | One component directory, for example `@vllnt/ui/button`, `@vllnt/ui/toggle-group`, `@vllnt/ui/dropdown-menu`: the same names the root exports from it |
| `@vllnt/ui/adapters/next` | `NextAdapter` — connects components to `next/link`, `next/image`, and App Router navigation |
| `@vllnt/ui/adapters/ai-sdk` | Projects AI SDK chat messages into agent UI state and submits tool approval decisions |
| `@vllnt/ui/utils` | `cn`, `cx` |
| `@vllnt/ui/theme-cookie` | `themeCookieScript`, `themeCookieString`: the theme cookie script and writer for a page with no React (imports no React) |
| `@vllnt/ui/tailwind-preset` | Tailwind CSS preset config |
| `@vllnt/ui/styles.css` | Full styles (Tailwind base + theme variables + utilities) |
| `@vllnt/ui/flow-diagram.css` | The `@xyflow/react` styles `FlowDiagram` needs. Import it next to `styles.css`, only in an app that renders `FlowDiagram` |
| `@vllnt/ui/themes/default.css` | Theme CSS variables only (no Tailwind base) |
| `@vllnt/ui/themes/presets.css` | Built-in color presets (applied via `data-theme`) |
| `@vllnt/ui/themes/products.css` | Product themes `maia` and `paas` (generated; applied via `data-theme`) |

### Bundle size

Import everything from `@vllnt/ui`; you pay only for what you use. The package ships one ESM file per module and marks only its CSS files as having side effects, so any bundler that honours `sideEffects` (webpack, Turbopack, Rollup, Vite, esbuild) drops the components you do not import. Heavy dependencies, such as the `CodeBlock` syntax highlighter and the `FlowDiagram` image export, load through `import()` only when used.

**Next.js App Router: import by subpath, or let Next prune the root.** With webpack (`next build --webpack`), a server component that imports from the root `@vllnt/ui` makes Next treat every `"use client"` module the root re-exports as a client reference, so the route ships client JS for components it never renders: about 500 KB gzipped more than the subpath import of the same component. Turbopack, the Next 16 default, prunes the root import itself. Under webpack, either add `experimental: { optimizePackageImports: ["@vllnt/ui"] }` to `next.config`, which brings a root import down to the size of the subpath import, or import from the component's subpath, which works with any bundler and config:

```tsx
import { Button } from "@vllnt/ui/button"; // server-safe: no client JS
import { ToggleGroup, ToggleGroupItem } from "@vllnt/ui/toggle-group"; // client component, and only its own code
import { cn } from "@vllnt/ui/utils";
```

A subpath is named after the component's directory (`src/components/<level>/<name>`) and exports exactly what the root exports from it. Subpaths are generated from the root barrel at build time, so the two cannot drift.

- A subpath brings the client modules of its own directory only. A few directories mix a server-safe component with a client one (`spinner` has `UnicodeSpinner`, `chart` has `AreaChart` and `LineChart`), so their subpath brings both.
- Hooks, theme presets and a few helpers (for example `copyText` and `statusDotVariants`) are not in a component directory, so they are root-only: import them from `@vllnt/ui`.
- Subpaths need `moduleResolution` set to `bundler`, `node16` or `nodenext` in TypeScript, as `@vllnt/ui/tailwind-preset` already does.

Every component pays a shared base of about 17 KB minified for `cn` (`tailwind-merge`, set up for the classes the kit uses, plus a small class joiner). `UnstyledButton`, `PlainSeparator` and `cx` skip it: they join classes with `cx` alone, so a conflicting class does not replace another, and each stays under 1.3 KB. Most single components then add a few KB on top: `Button` is about 20 KB in total. `UnstyledToggleGroup` imports neither `tailwind-merge` nor the variant helpers: about 41 KB minified against 59 KB for `ToggleGroup`, nearly all of it the ui-sdk core that every ui-sdk component shares. Import it from a `"use client"` module: a server component that imports `@vllnt/ui/toggle-group` also brings `ToggleGroup`. CI fails if a named import grows past its budget, or if any module grows past 320 KB up front (`pnpm -F @vllnt/ui size`).

## Theming

All colors are **OKLCH channel** CSS variables (`L C H`), consumed as
`oklch(var(--name) / <alpha-value>)`. Override them after importing styles:

```css
/* Light theme (the default values) */
:root {
  --background: 1 0 0;
  --foreground: 0 0 0;
  --primary: 0 0 0;
  --primary-foreground: 1 0 0;
  --secondary: 0.9703 0 0;
  --secondary-foreground: 0.2044 0 0;
  --muted: 0.9703 0 0;
  --muted-foreground: 0.525 0 0;
  --accent: 0.9703 0 0;
  --accent-foreground: 0.2044 0 0;
  --destructive: 0.55 0.2078 25.326;
  --destructive-foreground: 0.9848 0 0;
  --border: 0.9219 0 0;
  --input: 0.6167 0 0;
  --ring: 0.1445 0 0;
  --radius: 0.375rem;
  --card: 1 0 0;
  --card-foreground: 0 0 0;
  --popover: 1 0 0;
  --popover-foreground: 0 0 0;
}

/* Dark theme (applied via class="dark" on html/body) */
.dark {
  --background: 0 0 0;
  --foreground: 1 0 0;
  /* ... override other variables */
}
```

Use `@vllnt/ui/themes/default.css` instead of `@vllnt/ui/styles.css` if you only
want the variables without the Tailwind base layer.

### Runtime presets & the theme editor

Import `@vllnt/ui/themes/presets.css` and switch between built-in color presets
at runtime with `<ThemeSwitcher />` (or `setThemePreset` / `useThemePreset`),
which set `data-theme` on the document root. Render `<ThemePresetProvider />`
once near the root to restore the saved preset before paint.

### Product themes

`@vllnt/ui/themes/products.css` adds two product themes, generated from
`packages/design/tokens.json`. Import it after `styles.css`, set
`data-theme="maia"` or `data-theme="paas"` on `<html>`, and keep using the
`dark` class for dark mode:

```html
<html data-theme="maia" class="dark">
```

- `maia` (Ink) renders the same as the default theme, the vllnt theme you get
  with no `data-theme`: no accent, and `--primary` is the ink
  colour (black in light, white in dark). It overrides nothing, so
  `data-theme="maia"` renders as the core does: flat, monochrome, JetBrains
  Mono, radius 4 and 6 px. The attribute stays valid.
- `paas`: the core neutrals and status tones, JetBrains Mono for sans, display
  and mono with its own fallback stack, and `--opacity-grain` and
  `--opacity-contact` set to 0. Dark is the design default; light works too.

A theme cannot set `text-transform`: add `uppercase` where a Label is set in
capitals.

The package does not ship fonts. The core theme's `--font-sans`,
`--font-display` and `--font-mono` are one JetBrains Mono stack with system
monospace fallbacks. Load JetBrains Mono in your app, for example with
`next/font` or a font `<link>`; without it the stack falls back to the system
monospace font (`ui-monospace`).

Both define `success`, `warning`, `info`, `diff-added` and `diff-removed` roles
(the core theme defines them as well). Web `--radius` carries the theme's
`md` step only; the other radius steps ship in the `@vllnt/ui-core` outputs.

To design and export your own theme, use the visual editor at
[`/themes`](https://ui.vllnt.com/themes) — it exports a CSS block, a
`npx shadcn add` command, or design tokens.

## Component Patterns

All components follow these conventions:

- **`ref` as a prop** — React 19: components take `ref` like any other prop, with no `forwardRef` wrapper
- **`React.ComponentPropsWithoutRef`** — extends native HTML element props
- **`cn()` utility** — joins class values and merges Tailwind classes via `tailwind-merge`
- **CVA variants** — variant props defined with `cva` from `lib/variants`, which has the API of `class-variance-authority` without the dependency
- **ui-sdk behaviors** — accessible behavior (focus, keyboard, ARIA) via `@ui-sdk/react` + `@ui-sdk/core`
- **Slot support** — `asChild` prop for render delegation (a ui-sdk `render` element)

### Variant Pattern

```tsx
import { Button } from "@vllnt/ui";

// Button variants: "default" | "destructive" | "outline" | "secondary" | "ghost" | "link" | "unstyled"
// Button sizes: "default" | "sm" | "lg" | "icon" | "icon-lg"
<Button variant="outline" size="sm">Small Outline</Button>
```

### Style recipes

A component can keep its classes in a style recipe, `<name>.recipe.ts` next to
the component: plain data that imports nothing, so any web renderer (React
today; Web Components, Vue, Svelte or Solid later) reads the same classes.
Badge is the first (`badge.recipe.ts`). A recipe has the shape of a `cva`
config plus its base classes:

```ts
export const badgeRecipe = {
  base: "inline-flex items-center rounded-full border",
  variants: {
    size: { default: "px-2.5 py-0.5 text-xs", sm: "px-2 py-0" },
    tone: { solid: "" },
  },
  compoundVariants: [{ tone: "solid", class: "bg-primary" } as const],
  defaultVariants: { size: "default" } as const,
};

const badgeVariants = cva(badgeRecipe.base, badgeRecipe);
const className = cn(badgeVariants({ size, tone }), props.className);
```

Resolve a recipe with `cva`, then merge the result with the package's `cn`
(`lib/utils`, tailwind-merge). The merge is part of the recipe: it lets a later
class replace an earlier one. In Badge, `variant="secondary"` with
`tone="danger-tint"` gives `cva` output holding both `bg-secondary` and
`bg-destructive/10`, and `cn` drops the secondary classes. A renderer that
joins the classes without merging them draws the wrong surface.

- Put `as const` on each compound rule and on `defaultVariants`, so their
  values stay literal types.
- Import the recipe last in the component. The shadcn registry copies the
  recipe's text into the installed file in place of that import.
- That copy puts the recipe's top-level names (`badgeRecipe`, and helpers such
  as `filledPrimary`) in the component's scope, so they must not clash with
  names the component declares or imports.

### Composition Pattern

```tsx
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@vllnt/ui";

<Dialog>
  <DialogTrigger asChild>
    <Button>Open</Button>
  </DialogTrigger>
  <DialogContent>
    <DialogHeader>
      <DialogTitle>Title</DialogTitle>
      <DialogDescription>Description</DialogDescription>
    </DialogHeader>
  </DialogContent>
</Dialog>
```

## Components

### Form Controls

| Component | Import | Notes |
|-----------|--------|-------|
| `Button` | `{ Button, buttonVariants }` | Variants: default, destructive, outline, secondary, ghost, link, unstyled (no classes of its own). Sizes: default, sm, lg, icon, icon-lg |
| `Input` | `{ Input }` | Standard text input |
| `Textarea` | `{ Textarea }` | Multi-line text input |
| `Checkbox` | `{ Checkbox }` | ui-sdk checkbox |
| `RadioGroup` | `{ RadioGroup, RadioGroupItem }` | ui-sdk radio group |
| `Select` | `{ Select, SelectTrigger, SelectValue, SelectContent, SelectItem, ... }` | ui-sdk select |
| `Slider` | `{ Slider }` | ui-sdk slider |
| `Switch` | `{ Switch }` | ui-sdk switch |
| `Toggle` | `{ Toggle, toggleVariants }` | ui-sdk toggle |
| `ToggleGroup` | `{ ToggleGroup, ToggleGroupItem }` | ui-sdk toggle group |
| `InputOTP` | `{ InputOTP, InputOTPGroup, InputOTPSlot, InputOTPSeparator }` | ui-sdk OTP input |
| `Label` | `{ Label }` | ui-sdk label |
| `Calendar` | `{ Calendar }` | Date picker via ui-sdk |

### Layout

| Component | Import | Notes |
|-----------|--------|-------|
| `Card` | `{ Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter }` | Content container |
| `AspectRatio` | `{ AspectRatio }` | CSS `aspect-ratio` box |
| `ScrollArea` | `{ ScrollArea, ScrollBar }` | ui-sdk scroll area |
| `Separator` | `{ Separator }` | `div` line; `role="separator"` when not decorative |
| `ResizablePanel` | `{ ResizablePanel, ResizablePanelGroup, ResizableHandle }` | Via ui-sdk |
| `Collapsible` | `{ Collapsible, CollapsibleTrigger, CollapsibleContent }` | ui-sdk collapsible |
| `Carousel` | `{ Carousel, CarouselContent, CarouselItem, CarouselPrevious, CarouselNext }` | ui-sdk carousel |
| `Tabs` | `{ Tabs, TabsList, TabsTrigger, TabsContent }` | ui-sdk tabs |
| `Accordion` | `{ Accordion, AccordionItem, AccordionTrigger, AccordionContent }` | ui-sdk accordion |

### Feedback & Overlays

| Component | Import | Notes |
|-----------|--------|-------|
| `Dialog` | `{ Dialog, DialogTrigger, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogClose }` | ui-sdk modal dialog |
| `AlertDialog` | `{ AlertDialog, AlertDialogTrigger, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogAction, AlertDialogCancel }` | Confirmation dialog |
| `Sheet` | `{ Sheet, SheetTrigger, SheetContent, SheetHeader, SheetTitle, SheetDescription, SheetFooter, SheetClose }` | Slide-out panel |
| `Drawer` | `{ Drawer, DrawerTrigger, DrawerContent, DrawerHeader, DrawerTitle, DrawerDescription, DrawerFooter, DrawerClose }` | Bottom drawer via ui-sdk drawer |
| `Popover` | `{ Popover, PopoverTrigger, PopoverContent }` | ui-sdk popover |
| `Tooltip` | `{ Tooltip, TooltipTrigger, TooltipContent, TooltipProvider }` | ui-sdk tooltip (wrap app in `TooltipProvider`) |
| `HoverCard` | `{ HoverCard, HoverCardTrigger, HoverCardContent }` | ui-sdk hover card |
| `Toast` | `{ toast, Toaster }` | Toast notifications via ui-sdk toast. Add `<Toaster />` to layout, trigger with `toast()` |
| `Alert` | `{ Alert, AlertTitle, AlertDescription, alertVariants }` | Static alert banner |
| `Badge` | `{ Badge, badgeVariants }` | Inline status label. Variants: default, secondary, destructive, outline, soft. Sizes: default, header, inline, sm. Also `tone`, `border` and `dot` |
| `Skeleton` | `{ Skeleton }` | Loading placeholder |
| `Spinner` | `{ Spinner, UnicodeSpinner }` | Styled spinner + ASCII-art `UnicodeSpinner` for terminals / code blocks |

### Navigation

| Component | Import | Notes |
|-----------|--------|-------|
| `Command` | `{ Command, CommandInput, CommandList, CommandEmpty, CommandGroup, CommandItem, CommandSeparator }` | Command palette via ui-sdk command |
| `DropdownMenu` | `{ DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, ... }` | ui-sdk dropdown |
| `ContextMenu` | `{ ContextMenu, ContextMenuTrigger, ContextMenuContent, ContextMenuItem, ... }` | ui-sdk right-click menu |
| `Menubar` | `{ Menubar, MenubarMenu, MenubarTrigger, MenubarContent, MenubarItem, ... }` | ui-sdk menu bar |
| `NavigationMenu` | `{ NavigationMenu, NavigationMenuList, NavigationMenuItem, NavigationMenuTrigger, NavigationMenuContent, NavigationMenuLink }` | ui-sdk nav menu |
| `Breadcrumb` | `{ Breadcrumb }` | Breadcrumb navigation |
| `Pagination` | `{ Pagination }` | Page navigation |

### Data Display

| Component | Import | Notes |
|-----------|--------|-------|
| `Table` | `{ Table, TableHeader, TableBody, TableRow, TableHead, TableCell, TableCaption, TableFooter }` | Data table (use with `@tanstack/react-table` for sorting/filtering) |
| `Avatar` | `{ Avatar, AvatarImage, AvatarFallback }` | ui-sdk avatar |
| `AreaChart` | `{ AreaChart }` | Chart component |
| `BarChart` | `{ BarChart }` | Chart component |
| `LineChart` | `{ LineChart }` | Chart component |
| `CodeBlock` | `{ CodeBlock }` | Syntax-highlighted code via `react-syntax-highlighter` |
| `FlowDiagram` | `{ FlowDiagram, FlowControls, FlowFullscreen, FlowErrorBoundary, useFlowDiagram }` | Flow diagram via `@xyflow/react`; also import `@vllnt/ui/flow-diagram.css`. Extras: custom controls, fullscreen wrapper, error boundary, and the `useFlowDiagram` hook for imperative access. |
| `TableOfContents` | `{ TableOfContents }` | Page table of contents |

### App Components

| Component | Import | Notes |
|-----------|--------|-------|
| `ThemeProvider` | `{ ThemeProvider }` | Requires `next-themes`. Wrap app root |
| `ThemeToggle` | `{ ThemeToggle }` | Light/dark mode toggle. Requires `ThemeProvider` |
| `LangProvider` | `{ LangProvider }` | Language context provider |
| `NavbarSaas` | `{ NavbarSaas }` | Full-featured SaaS navbar. Uses the framework adapter |
| `Sidebar` | `{ Sidebar }` | Collapsible sidebar |
| `SidebarProvider` | `{ SidebarProvider, useSidebar }` | Sidebar state management |
| `SidebarToggle` | `{ SidebarToggle }` | Sidebar expand/collapse button |
| `SearchBar` | `{ SearchBar }` | Search input with filtering |
| `SearchDialog` | `{ SearchDialog }` | Full-screen search dialog |

### Content & Tutorial

| Component | Import | Notes |
|-----------|--------|-------|
| `MDXContent` | `{ MDXContent }` | MDX renderer |
| `TutorialMDX` | `{ TutorialMDX, mdxComponents }` | Tutorial MDX with custom components |
| `Callout` | `{ Callout }` | Info/warning/error callout box |
| `ProTip` | `{ ProTip, CommonMistake }` | Tip and mistake callouts |
| `Quiz` | `{ Quiz }` | Interactive quiz |
| `Exercise` | `{ Exercise }` | Interactive exercise |
| `StepByStep` | `{ StepByStep, Step }` | Numbered step guide |
| `CodePlayground` | `{ CodePlayground, FileTree }` | Code editor with file tree |
| `Terminal` | `{ Terminal, SimpleTerminal }` | Terminal emulator UI |
| `VideoEmbed` | `{ VideoEmbed }` | Responsive video embed |
| `Flashcard` | `{ Flashcard }` | Flip-card for spaced repetition |
| `Stepper` | `{ Stepper }` | Linear progress stepper |
| `Tour` | `{ Tour }` | Guided product tour |
| `Annotation` | `{ Annotation, Highlight }` | Inline annotation block + inline `Highlight` span for in-prose emphasis |
| `LearningObjectives` | `{ LearningObjectives, Prerequisites, Summary }` | Objectives list plus companion `Prerequisites` and `Summary` blocks |
| `KeyConcept` | `{ KeyConcept, Glossary }` | Concept callout + `Glossary` term list |
| `Comparison` | `{ Comparison, BeforeAfter }` | Side-by-side compare block + `BeforeAfter` slider |
| `CompletionDialog` | `{ CompletionDialog }` | End-of-flow celebration dialog |
| `TruncatedText` | `{ TruncatedText }` | Expand-on-overflow text block |
| `TableOfContentsPanel` | `{ TableOfContentsPanel }` | Sidebar TOC panel |
| `ThinkingBlock` | `{ ThinkingBlock }` | Collapsible reasoning block |

### AI

| Component | Import | Notes |
|-----------|--------|-------|
| `AIChatInput` | `{ AIChatInput }` | Chat composer with submit + attachments |
| `AIMessageBubble` | `{ AIMessageBubble }` | User/assistant message bubble |
| `AIStreamingText` | `{ AIStreamingText }` | Token-stream renderer |
| `AIToolCallDisplay` | `{ AIToolCallDisplay }` | Tool-use invocation render |
| `AISourceCitation` | `{ AISourceCitation }` | Inline citation reference |
| `ModelSelector` | `{ ModelSelector }` | Model picker (provider-agnostic) |

The [recorded agent conversation](https://storybook.vllnt.com/?path=/story/ai-conversationthread--agent-replay) shows how to render ordered tool and approval events with `ConversationThread`, `AIToolCallDisplay` and `ApprovalRequest`.

### Financial

| Component | Import | Notes |
|-----------|--------|-------|
| `CandlestickChart` | `{ CandlestickChart }` | OHLC candlestick chart |
| `MarketTreemap` | `{ MarketTreemap }` | Market-cap treemap |
| `OrderBook` | `{ OrderBook }` | Bid/ask depth book |
| `TickerTape` | `{ TickerTape }` | Horizontal ticker marquee |
| `SparklineGrid` | `{ SparklineGrid }` | Grid of inline sparklines |
| `WalletCard` | `{ WalletCard }` | Balance / portfolio card |
| `Watchlist` | `{ Watchlist }` | Tracked-symbol list |

### Ops / Status

| Component | Import | Notes |
|-----------|--------|-------|
| `StatusBoard` | `{ StatusBoard }` | Grid of service statuses |
| `StatusIndicator` | `{ StatusIndicator }` | Inline dot + label |
| `LiveFeed` | `{ LiveFeed }` | Append-only event feed |
| `WorldClockBar` | `{ WorldClockBar }` | Multi-timezone clock bar |
| `SeverityBadge` | `{ SeverityBadge }` | Severity-level badge |
| `RoleBadge` | `{ RoleBadge }` | User-role badge |
| `ScopeSelector` | `{ ScopeSelector }` | Scope / environment picker |

### Billing & Plans

| Component | Import | Notes |
|-----------|--------|-------|
| `SubscriptionCard` | `{ SubscriptionCard }` | Plan pricing / feature card |
| `PlanBadge` | `{ PlanBadge }` | Tier indicator |
| `CreditBadge` | `{ CreditBadge }` | Remaining-credit pill |
| `UsageBreakdown` | `{ UsageBreakdown }` | Usage-by-category breakdown |

### Animation

| Component | Import | Notes |
|-----------|--------|-------|
| `AnimatedText` | `{ AnimatedText }` | Text enter-animations |
| `BorderBeam` | `{ BorderBeam }` | Animated gradient border |
| `Marquee` | `{ Marquee }` | Infinite scroll marquee |
| `NumberTicker` | `{ NumberTicker }` | Animated number counter |
| `Spinner` | `{ Spinner, UnicodeSpinner }` | Styled spinner + ASCII-art `UnicodeSpinner` for terminals / code blocks |

### Form Additions

| Component | Import | Notes |
|-----------|--------|-------|
| `DatePicker` | `{ DatePicker }` | Composed `Calendar` + `Popover` |
| `FileUpload` | `{ FileUpload }` | Drag-drop file input |
| `NumberInput` | `{ NumberInput }` | Numeric input w/ steppers |
| `PasswordInput` | `{ PasswordInput }` | Input w/ show-password toggle |
| `InlineInput` | `{ InlineInput }` | Click-to-edit inline input |
| `Combobox` | `{ Combobox }` | Typeahead select |
| `Rating` | `{ Rating }` | Star rating input (ui-sdk rating) |

### Data & Metrics

| Component | Import | Notes |
|-----------|--------|-------|
| `DataTable` | `{ DataTable }` | High-level table w/ sort/filter (TanStack) |
| `DataList` | `{ DataList }` | Label/value list |
| `StatCard` | `{ StatCard }` | KPI tile |
| `MetricGauge` | `{ MetricGauge }` | Gauge chart |
| `ActivityHeatmap` | `{ ActivityHeatmap }` | GitHub-style contribution grid |
| `ActivityLog` | `{ ActivityLog }` | Audit-trail feed |
| `TableOfContents` | `{ TableOfContents }` | Inline TOC |

### App Shell (extended)

| Component | Import | Notes |
|-----------|--------|-------|
| `CategoryFilter` | `{ CategoryFilter }` | Chip-based category filter |
| `FilterBar` | `{ FilterBar }` | Multi-facet filter row |
| `CookieConsent` | `{ CookieConsent }` | Cookie-consent banner |
| `Slideshow` | `{ Slideshow }` | Hero slideshow |
| `CountdownTimer` | `{ CountdownTimer }` | Event countdown |
| `AvatarGroup` | `{ AvatarGroup }` | Stacked avatar group |
| `FloatingActionButton` | `{ FloatingActionButton }` | Anchored FAB |
| `SocialFAB` | `{ SocialFab }` | Social-links FAB |
| `KeyboardShortcutsHelp` | `{ KeyboardShortcutsHelp }` | Cmd-? shortcut dialog |
| `ShareDialog` | `{ ShareDialog }` | Shareable-link dialog |
| `HorizontalScrollRow` | `{ HorizontalScrollRow }` | Scroll-snap row |
| `ViewSwitcher` | `{ ViewSwitcher }` | Grid/list toggle |

## Utilities

```tsx
import { cn } from "@vllnt/ui";

// Merge Tailwind classes
<div className={cn("p-4 bg-primary", isActive && "bg-accent", className)} />
```

### Hooks

| Hook | Purpose |
|------|---------|
| `useDebounce(value, delayMs)` | Returns the value after `delayMs` of idle — ideal for search inputs. |
| `useHorizontalScroll(ref)` | Drives the behavior used by `HorizontalScrollRow` — wheel → horizontal scroll, scroll-snap helpers. |
| `useMobile(breakpoint?)` | Boolean for "viewport is below breakpoint" (default `768`). SSR-safe. |
| `useSidebar()` | Reads `SidebarProvider` state — `{ open, setOpen, toggle }`. Throws outside a provider. |
| `useFlowDiagram(options)` | Imperative controller for `FlowDiagram` — fit view, zoom, export to PNG. |
| `useSocialFab()` | Drives the open/close state of `SocialFab`. |

```tsx
import { useDebounce, useMobile } from "@vllnt/ui";

const query = useDebounce(input, 300);
const isMobile = useMobile();
```

## Types

```tsx
import type {
  Content,
  ContentMeta,
  ContentProgress,
  ContentSection,
  DifficultyLevel,
  UISupportedLanguage,
} from "@vllnt/ui";
```

## Requirements

- React >= 19.0.0
- Tailwind CSS ^3.4.0 (`size-*`, `text-balance` and `has-[...]` utilities need 3.4; Tailwind 4 is not supported)
- `next-themes` >= 0.4.0 (required peer: `ThemeProvider`, `Toaster`, `ThemeBar`, `ThemeToggle` and `FlowDiagram` import it, and a build without it fails)
- Next.js >= 15.0.0 (optional peer for `@vllnt/ui/adapters/next`; see Peer Dependencies for adapter setup). Next 14 peers React 18, and with React 19 its app router fails to prerender `Dialog` and `Carousel`. See [MIGRATION.md](./MIGRATION.md) for how each range was checked.

## License

MIT
