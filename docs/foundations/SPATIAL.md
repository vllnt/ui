# RFC: spatial-ready foundations

| | |
| --- | --- |
| **Status** | RFC, open for review on the lane board (#622). No code until the review is resolved. |
| **Target** | `@vllnt/ui` 0.5.0 and the matching `@vllnt/ui-core` minor. 0.4.0 has shipped (`packages/ui/CHANGELOG.md:54`) and does not change. |
| **Owners** | Tokens and the contract (`packages/design`, `packages/ui-core`): the shared lane. Web components: the web lane. Native components: the native lane. Penpot libraries: the Penpot library owner. Lanes are in `docs/agents/LANES.md`. |
| **Not in scope** | A spatial renderer (visionOS, glasses). This RFC is foundations only. |
| **Checked against** | `main` on 3 Dec 2026. Every "today" claim cites a file and line. |

## Words used here

- **Spatial:** an interface placed in 3D space around the user, such as visionOS or AR glasses.
- **Gaze:** looking at a control to target it. In spatial, gaze plays the part hover plays for a mouse.
- **Hit area (target):** the region that accepts a tap or click. It can be bigger than what you see.
- **Depth step:** how far a surface sits above the page. Step 0 is the page itself.
- **Hairline:** a 1 px border. On a black page it is often the only edge a surface has.
- **Coarse pointer:** a finger or other imprecise input. CSS detects it with `@media (pointer: coarse)`.
- **Glass:** a translucent, blurred surface. In this library it is opt-in.

## 1. Why

Touch, AR and spatial interfaces can't rely on hover, a fine pointer or colour to show what you can act on. The aim: **anyone can tell what is interactive and what is not**, on every input, through depth, shape and focus. Mouse and keyboard keep working exactly as today.

We set this in the tokens and in one behaviour contract now. Web, native and a later spatial renderer then read the same source, and no one retrofits every component later.

## 2. Owner decisions this RFC keeps

1. **Flat is the default; glass is opt-in.** A surface is a border plus `bg-card` or `bg-popover`, with no shadow, in light and in dark (`DESIGN.md:326`, `AGENTS.md:19`). Glass turns on only inside `data-glass="on"` (`DESIGN.md:354`, `DESIGN.md:386`).
2. **Dark is pure black.** `--background`, `--card`, `--popover` and `--muted` are `#000` in dark (`packages/design/tokens.json:12`, `:24`, `:36`, `:72`; `DESIGN.md:97`). A hairline `--border` (`#262626`, `tokens.json:156`) gives a surface its edge, and `packages/ui/src/components/black-surface-borders.test.ts:7` guards it.

Depth in this RFC never adds a default shadow and never lifts a dark surface off `#000` unless the review answers Q1 that way.

## 3. What exists today

| Area | Today on `main` | Gap for spatial |
| --- | --- | --- |
| Depth steps | `depth.z-0` to `z-4`. Each has an `offset` (0, 2, 8, 16, 32 px), a `shadow` and a glass `tint` (`tokens.json:719`). They are CSS variables such as `--depth-z-1-offset` (`packages/ui/themes/default.css:86`). | No step says which border or surface fill it uses. Nothing names what each step is for, except the token role text. |
| Shadows | `shadow.raised`, `shadow.overlay` and `shadow.floating` are empty in both modes (`tokens.json:509`), so they render `0 0 #0000` (`default.css:83`). The Tailwind `shadow-*` classes read them (`packages/ui/src/tailwind-preset.ts:44`). | None: flat is the decision. A theme that wants shadows sets these three tokens. |
| Old elevation | `elevation.none/sm/md/lg` still hold black-alpha shadows (`tokens.json:502`). They are not exported to Penpot (`packages/design/scripts/lock2-tokens.test.mjs:303`), and the preset no longer reads them. | Dead data next to `shadow.*`. |
| Hover and selected fill | `--secondary` (`#262626` in dark, `tokens.json:60`) is the hover and selected fill. `--muted` is black in dark, so fills moved off it (`packages/ui/src/components/muted-state-feedback.test.ts:15`). The focus ring uses `--ring` (`tokens.json:168`; `DESIGN.md:506`). | No single state set. No "static surfaces never respond" rule. Gaze is not modelled. |
| Targets | `size.target.min` = 44 px (`tokens.json:485`). `size.control-xs` = 32 px, and 44 px under `(pointer: coarse)` (`tokens.json:468`; `default.css:192`). The switch is by pointer, never by screen width (`DESIGN.md:531`). Penpot keeps a compact 24 density (`DESIGN.md:533`). Native uses a fixed 44 pt floor (`packages/ui-native/src/primitives/interaction-state.ts:71`) and waits for this RFC to make it a token (`interaction-state.ts:53`). | No 24 px pointer floor and no 60 pt spatial target in code. No explicit input mode. |
| Motion | `motion.duration.fast/base/slow` (100, 200, 300 ms) and `motion.easing.enter/exit/layout` (`tokens.json:746`). | No press or raise tokens. |
| Exit animations | Overlays play their exit on `data-[closed]:` classes. ui-sdk writes `data-closed` one frame before React writes `data-state="closed"`, so a `data-[state=closed]:` class misses the exit (`packages/ui/CHANGELOG.md:657`). `packages/ui/src/lib/overlay-exit-classes.test.ts:10` checks that those classes compile. | None. New motion must follow the same rule. |
| Reduced motion | One rule in `packages/ui/styles.css:888` finishes `animate-in`, `animate-out`, `transition`, `transition-all`, `transition-transform` and `transition-[...]` at once. Colour, opacity and shadow transitions are left alone. `packages/ui/src/lib/reduced-motion.test.tsx:21` tests it. `LiquidGlass` stops its sheen (`atoms/liquid-glass/liquid-glass.tsx:43`) and `TiltCard` stays flat (`atoms/tilt-card/tilt-card.tsx:50`). | Motion driven by script is not covered. `Globe3D` rotates by `requestAnimationFrame` (`organisms/globe-3d/globe-3d.tsx:389`), with `autoRotate` on by default (`globe-3d.tsx:583`), and does not check reduced motion. |
| Reduced transparency | Inside a glass scope, CSS swaps glass for solid under `prefers-reduced-transparency: reduce`, `prefers-contrast: more` and `forced-colors: active` (`packages/ui/themes/default.css:253`, `packages/ui/styles.css:286`; `DESIGN.md:399`). Outside a glass scope everything is already solid. Native turns its glass off on iOS Reduce Transparency (`packages/ui-native/src/theme/glass-availability.tsx:62`). | None for web and native. A spatial renderer must do the same. |
| Texture | `opacity.grain` and `opacity.contact` set a Surface grain and contact-shadow layer (`tokens.json:493`, `:497`). Nothing draws either unless it opts in (`DESIGN.md:345`). | The contact shadow is a depth cue tied to no step. |

Component paths in the table are under `packages/ui/src/components/`.

## 4. Proposal

### 4.1 Depth: give each existing step a role, a border and a surface

We keep `depth.z-0` to `z-4` as the one source. We add no parallel set. Each step gets a role name and two new fields.

| Step | Role | Use |
| --- | --- | --- |
| `z-0` | base | The page and static content |
| `z-1` | raised | Interactive controls at rest: buttons, inputs, chips, cards that act |
| `z-2` | overlay | Popovers, menus, dropdowns, tooltips, dialogs |
| `z-3` | floating | Sticky toolbars, docks, toasts |
| `z-4` | modal | The topmost surface above a scrim |

Fields per step. **New** marks what this RFC adds.

| Field | Web | Native | Spatial (future renderer) |
| --- | --- | --- | --- |
| `border` (**new**) | `--border` for `z-0` to `z-2`; a brighter step for `z-3` and `z-4` (Q1) | border colour | rim light |
| `surface` (**new**) | **Light:** `--background`, then `--card` and up. **Dark:** `#000` on every step by default (Q1). | background colour | material tint |
| `shadow` (exists) | `shadow.raised/overlay/floating`, empty by default | `elevation` and iOS shadow props, from the same token (`packages/design/scripts/generate-tokens.mjs:956`) | none: depth is physical |
| `offset` (exists) | not drawn | not drawn | the z-offset: 0, 2, 8, 16, 32 (Q2) |
| `tint` (exists) | glass opacity, used only inside a glass scope | glass opacity, used only when glass is on | material thickness |

Rules:

- **Flat and pure black hold.** On web, depth is a hairline first, then a light-mode surface step. There is no shadow unless a theme sets the `shadow.*` tokens.
- **`elevation.*` goes.** Deprecate `elevation.sm/md/lg` in 0.5.0 and point readers at `shadow.*`. Remove it in 1.0.
- **Contact shadow.** `opacity.contact` belongs to `z-1`. When a component turns it on, it is the light-mode raise cue under a control.
- **Glass is a material, not a step.** A step's `tint` applies only inside `data-glass="on"`. Under reduced transparency the step stays, the glass goes (§3, Reduced transparency).

### 4.2 The affordance contract

Every interactive component uses **one state set**, driven by tokens.

| State | Trigger | Web | Notes |
| --- | --- | --- | --- |
| `rest` | none | `z-1`: hairline and shape (`radius.control`) | Recognisable at rest, without colour |
| `hover` / `gaze` | pointer hover, or gaze | the `--secondary` fill; a surface that floats goes up one step | Gaze uses the hover tokens |
| `focus-visible` | keyboard or switch focus | `--ring` ring, 2 px plus offset, never removed | Already required (`DESIGN.md:506`) |
| `pressed` | pointer down, tap, pinch | back to `z-0`, hairline kept, scale 0.98, `motion.press` | No layout shift. 0.98 is inside the ±2% limit (`DESIGN.md:448`) |
| `selected` | `aria-selected`, `aria-pressed`, `data-state=on` | `--secondary` fill plus a mark that is not colour: check, dot, weight or underline | Never colour only (`DESIGN.md:509`) |
| `disabled` | `disabled` or `aria-disabled` | flat at `z-0`, 50% opacity, no hover | |

Three rules:

1. **Recognisable without colour.** An interactive element differs from static content by its hairline, shape and focus ring. This is WCAG 1.4.1.
2. **Static surfaces never respond.** A `z-0` surface (Card, Section, Panel) does not change on hover, unless the whole surface is the action. Then it follows the contract (Q4).
3. **Nothing is hover-only.** Every tooltip, hover card or hover detail also opens on `focus-visible` and on long-press. This is WCAG 1.4.13. Today no test checks the focus path of `Tooltip` or `HoverCard`.

Each rule gets a test whose failure message names the fix, like `muted-state-feedback.test.ts:15` does:

- **A1:** a `hover:` class on a component with no interactive role or element fails.
- **A2:** a Tooltip or HoverCard trigger with no focus path fails.
- **A3:** an interactive component with no `focus-visible` style fails.

### 4.3 Input-agnostic targets

The sizes stay 24, 44 and 60. Code agrees: 44 is today's `size.target.min` (`tokens.json:485`), and 24 is Penpot's compact density (`DESIGN.md:533`).

| Token | Value | Source |
| --- | --- | --- |
| `size.target.pointer` | 24 px | WCAG 2.2 SC 2.5.8, the minimum for pointer input |
| `size.target.touch` | 44 pt (2.75rem) | Apple HIG and WCAG 2.5.5 AAA. Today's `size.target.min` becomes an alias of it. |
| `size.target.spatial` | 60 pt | Apple visionOS guidance for gaze targets |

**Input mode.** The root can carry `data-input="pointer" | "touch" | "spatial"`. With no attribute, `(pointer: coarse)` means `touch` and anything else means `pointer`. An attribute wins. `spatial` is only ever set by hand. The mode sets two CSS variables:

- `--target-min`: one of the three tokens.
- `--density`: 1, 1.15 or 1.35 (Q3). It scales control padding and the gaps between controls.

**Layouts don't change.** A control grows its hit area with `min-height` and `min-width: var(--target-min)`. Where the visible size must stay, such as an icon in a dense toolbar, an invisible `::after` grows the hit area instead. No breakpoint, column count or reflow depends on the mode. This extends today's rule: switch by pointer, never by screen width (`DESIGN.md:531`).

Today's coarse-pointer rule (`size.control-xs` → 44, `default.css:192`) becomes the `touch` case of this mechanism, not a separate rule.

**Native.** ui-core exports the three tokens. `@vllnt/ui-native` uses `touch` by default and reads it in place of its local 44 (`interaction-state.ts:71`). A future spatial renderer uses `spatial`.

### 4.4 Motion

| Token | Value | Use |
| --- | --- | --- |
| `motion.press` | `duration.fast` (100 ms), `easing.exit` | Pressed sink: scale 0.98, down one step |
| `motion.raise` | `duration.base` (200 ms), `easing.enter` | Hover or gaze raise, overlay entry |

- **Exits use `data-closed`.** An exit that uses `motion.raise` in reverse is written as a `data-[closed]:` class, as the overlays do today (`CHANGELOG.md:657`).
- **Reduced motion keeps today's rule.** The CSS rule in `styles.css:888` already finishes `transition-transform` at once, so no `motion-reduce:` class is needed for these tokens. The proposal adds one thing: under reduced motion the press also drops its scale, so nothing moves. The state still shows through the fill, hairline and ring.
- **Script-driven motion checks the setting.** Any component that animates from script (`requestAnimationFrame`, timers) reads `usePrefersReducedMotion` (`packages/ui/src/lib/use-prefers-reduced-motion.ts`) and stops, as `TiltCard` does. `Globe3D` auto-rotation is the known gap (§3). A test fails a component that calls `requestAnimationFrame` without it.

### 4.5 Penpot

The depth fields (§4.1) and the target tokens (§4.3) go into the shared core set of the three libraries, and the states are bound on the Atoms controls. They ship as one library lock, after this RFC is accepted and the code tokens merge. Penpot names equal code names.

## 5. Lanes and order

1. **This RFC:** reviewed on #622. Changes are folded back in, then it merges as docs.
2. **Shared lane** (one `tokens:` PR): add `border` and `surface` to `depth.z-*`, add `size.target.{pointer,touch,spatial}` and `motion.{press,raise}` to `tokens.json`, deprecate `elevation.*`, and regenerate the outputs, including the ui-core export and the native token maps.
3. **Web lane:** the `data-input` mechanism in the theme CSS, the A1 to A3 tests and the script-motion test, then component adoption in waves, atoms first. Fix `Globe3D` reduced motion in the first wave.
4. **Native lane:** every foundation component follows §4.2 (states, nothing hover-only) and §4.3 (`touch` targets). It keeps its local 44 until step 2 merges, then reads the token.
5. **Penpot:** §4.5, after step 2.

## 6. Definition of done for 0.5.0 (runnable checks)

| # | Check |
| --- | --- |
| S1 | `pnpm tokens:check` passes, and `tokens.json` has `border` and `surface` on `depth.z-0` to `z-4`, the three target tokens and the two motion tokens |
| S2 | The ui-core unit tests assert the exported depth, target and motion values, and that native maps each step's shadow to `elevation` |
| S3 | The A1, A2 and A3 tests and the script-motion test pass on `packages/ui`. Each one is shown to fail on a planted mistake. |
| S4 | A Playwright check at `data-input=pointer`, `touch` and `spatial` measures every interactive atom's hit area: at least 24, 44 or 60 px, with the same layout box for static content in all three modes |
| S5 | Storybook axe shows 0 WCAG 2.2 AA violations, with 2.5.8 and 1.4.13 included |
| S6 | Native: the `ui-native` tests assert targets of at least 44 pt, and focus and long-press paths, on the foundation components |

## 7. Open questions for review

1. **Dark surface steps.** Should `z-2` to `z-4` get a fill step in dark (for example `#0a0a0a` or `#111`)? Or do they stay `#000` with a brighter hairline only? The proposal is hairline-only, with `z-3` and `z-4` on a `#3a3a3a` hairline. That keeps "dark is pure black" literal.
2. **Spatial offsets.** Do the existing offsets (0, 2, 8, 16, 32) become the spatial z-offset in points, or are they web-only and spatial gets its own values when a renderer exists?
3. **Density.** Are 1, 1.15 and 1.35 right for pointer, touch and spatial? The alternative is a fixed spacing step per mode.
4. **Whole-surface actions.** May a card that is one link raise on hover (the rule 2 exception), or must it use an explicit inner action?
5. **Grain.** Is the Surface grain part of `z-1` in spatial (a material texture), or web-only?
