<div align="center">

# @vllnt/ui

**333 accessible React components** built on Vercel's [ui-sdk](https://ui-sdk.dev) behaviors and styled with [Tailwind CSS](https://tailwindcss.com).

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-blue)](https://www.typescriptlang.org)
[![npm](https://img.shields.io/npm/v/@vllnt/ui)](https://www.npmjs.com/package/@vllnt/ui)

[Documentation](https://ui.vllnt.com) · [Storybook](https://storybook.vllnt.com) · [Registry](https://ui.vllnt.com/components) · [GitHub](https://github.com/vllnt/ui)

</div>

---

## Features

- **333 components** — primitives (Button, Input), composites (Command, DataTable, Carousel), and domain families (AI, Financial, Ops, Educational, Billing, Animation, Maps, Canvas, Timelines)
- **Accessible by default** — ui-sdk handles focus, keyboard nav, and ARIA
- **Tailwind CSS** — variant-driven styling (a built-in `cva` helper, no extra dependency) with full theme override via CSS variables
- **shadcn-compatible registry** — install individual components with `shadcn add`
- **TypeScript strict** — fully typed with exported prop interfaces
- **Tested** — unit tests (Vitest) + visual regression (Playwright CT) + Storybook
- **React Native renderer** — 184 native component modules on npm as `@vllnt/ui-native`, in a separate renderer with shared tokens, native accessibility, and no web runtime dependency

## Install

```bash
pnpm add @vllnt/ui
```

> Published on the public [npm registry](https://www.npmjs.com/package/@vllnt/ui) with signed provenance. See [`packages/ui/README.md`](packages/ui/README.md) for full setup.

### shadcn registry

Copy individual components into your app with the [shadcn](https://ui.shadcn.com) CLI. The CLI installs `@vllnt/ui` as a dependency.

```bash
pnpm dlx shadcn@latest add https://ui.vllnt.com/r/button.json
```

Or by the `@vllnt-ui` namespace, which is listed in the [shadcn registry index](https://ui.shadcn.com/r/registries.json) (add `"@vllnt-ui": "https://ui.vllnt.com/r/{name}.json"` to your `components.json` `registries`):

```bash
pnpm dlx shadcn@latest add @vllnt-ui/button
```

Use the preset and stylesheet, and include the copied paths in Tailwind `content`. [Registry Tailwind setup](https://ui.vllnt.com/docs/installation)

## React Native

The native renderer is separate so React DOM and ui-sdk dependencies never enter Metro. It is published on npm as `@vllnt/ui-native` and depends on `@vllnt/ui-core`. `latest` is the stable release; `canary` is the preview channel (`pnpm add @vllnt/ui-core@canary @vllnt/ui-native@canary`).

```bash
pnpm add @vllnt/ui-core @vllnt/ui-native
```

```tsx
import { Button, ThemeProvider } from "@vllnt/ui-native";

export function NativeExample() {
  return (
    <ThemeProvider colorScheme="system">
      <Button onPress={() => {}}>Save changes</Button>
    </ThemeProvider>
  );
}
```

The package contains 184 foundation, form, data, content, AI, learning, motion, utility, control, overlay, and navigation modules. Its checks run in Jest and Metro; a physical-device pass with VoiceOver and TalkBack is not part of the release gate yet, so test your own screens on a device. Browse the [React Native catalog](https://ui.vllnt.com/components?platform=native), switch to Native on the [unified installation guide](https://ui.vllnt.com/docs/installation?platform=native), or inspect the [machine-readable native manifest](https://ui.vllnt.com/r/native/registry.json). `@vllnt/ui` remains the stable Web renderer with its existing API and release path.

## Quick Start

```tsx
import "@vllnt/ui/styles.css";
// import "@vllnt/ui/flow-diagram.css"; // only in an app that renders FlowDiagram
import { Button, Card, Badge } from "@vllnt/ui";

export default function App() {
  return (
    <Card>
      <Badge variant="secondary">New</Badge>
      <Button variant="default">Get Started</Button>
    </Card>
  );
}
```

### Tailwind Preset

```ts
// tailwind.config.ts
import uiPreset from "@vllnt/ui/tailwind-preset";

export default {
  presets: [uiPreset],
  // Tailwind 3 ignores a preset's `content` once you set your own, so spread
  // it in: it names the package's compiled components wherever they are
  // installed.
  content: ["./src/**/*.{ts,tsx}", ...uiPreset.content],
};
```

### shadcn Registry

Install individual components directly:

```bash
pnpm dlx shadcn@latest add https://ui.vllnt.com/r/button.json
```

## Development

```bash
git clone https://github.com/vllnt/ui.git
cd ui
pnpm install
pnpm dev
```

| Script | Description |
|--------|-------------|
| `pnpm dev` | Start dev servers |
| `pnpm build` | Build all packages |
| `pnpm lint` | Lint all packages |
| `pnpm test:once` | Run tests (single run) |
| `pnpm check:circular` | Detect circular imports |
| `pnpm ci:native` | Verify core/native packages and Expo bundles |
| `pnpm tokens:check` | Check generated web/native token drift |

## Theming

Override CSS variables after importing styles:

```css
:root {
  --primary: 0.45 0.16 255;
  --primary-foreground: 0.98 0 0;
}
```

## Components

<details>
<summary>Selected components by category (333 total in the full catalog)</summary>

Browse all 333 components with live demos and install snippets at [ui.vllnt.com/components](https://ui.vllnt.com/components).

| Category | Components |
|----------|------------|
| **Primitives (ui-sdk)** | Accordion, Alert Dialog, Aspect Ratio, Avatar, Checkbox, Collapsible, Context Menu, Dialog, Dropdown Menu, Hover Card, Label, Menubar, Navigation Menu, Popover, Radio Group, Scroll Area, Select, Separator, Slider, Switch, Tabs, Toggle, Toggle Group, Tooltip |
| **Layout** | Card, Carousel, Resizable, Sheet, Drawer, Horizontal Scroll Row, View Switcher |
| **Forms** | Button, Input, Input OTP, Inline Input, Number Input, Password Input, Textarea, Date Picker, File Upload, Combobox, Command, Rating |
| **Feedback** | Alert, Badge, Callout, Skeleton, Spinner, Toast, Tour |
| **Navigation** | Breadcrumb, Pagination, Sidebar, Sidebar Provider, Sidebar Toggle, Skip Link, Search Bar, Search Dialog, Keyboard Shortcuts Help, Floating Action Button, Social FAB |
| **Data / Charts** | Area Chart, Bar Chart, Line Chart, Metric Gauge, Activity Heatmap, Activity Log, Table, Data Table, Data List, Stat Card, Number Ticker |
| **AI** | AIChatInput, AIMessageBubble, AISourceCitation, AIStreamingText, AIToolCallDisplay, ThinkingBlock |
| **Financial** | Candlestick Chart, Market Treemap, Order Book, Ticker Tape, Sparkline Grid, Wallet Card, Watchlist |
| **Ops / Status** | Status Board, Status Indicator, Live Feed, World Clock Bar, Severity Badge, Role Badge, Scope Selector |
| **Billing / Plans** | Subscription Card, Plan Badge, Credit Badge, Usage Breakdown |
| **Content** | Audio Player, Blog Card, Pro Tip, Code Block, Code Playground, Comparison, FAQ, Flow Diagram, MDX Content, Profile Section, Terminal, Video Embed, Marquee, Animated Text, Border Beam, TL;DR Section, Share Section, Share Dialog |
| **Tutorial / Educational** | Content Intro, Exercise, Flashcard, Key Concept, Learning Objectives, Progress Bar, Progress Card, Quiz, Step-by-Step, Step Navigation, Stepper, Tutorial Card, Tutorial Complete, Tutorial Filters, Tutorial Intro Content, Tutorial MDX, Checklist, Annotation, Completion Dialog, Truncated Text, Table of Contents, Table of Contents Panel |
| **App Shell** | Site Shell, Site Header, Site Header Static, Site Footer, Launcher Dock, Navbar SaaS, Model Selector, Lang Provider, Theme Provider, Theme Bar, Theme Toggle, Category Filter, Filter Bar, Cookie Consent, Slideshow, Countdown Timer, Avatar Group |

</details>

## AI agents

Building with an AI coding agent? Install the [`vllnt-ui` skill](skills/vllnt-ui/SKILL.md) — it gives agents the component set, design tokens, and usage patterns, pointing to the live registry and [`DESIGN.md`](https://ui.vllnt.com/DESIGN.md) for current detail. Agents working *in this repo* should read [AGENTS.md](AGENTS.md).

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Bugs and feature requests: [issues](https://github.com/vllnt/ui/issues). Security: [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE)
