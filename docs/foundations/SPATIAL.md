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
- **Intent:** a request to activate, dismiss, go to the next item or go to the previous item. A gesture, a spoken phrase or an agent can raise one. It runs the same action as a key.
- **Hit area (target):** the region that accepts a tap or click. It can be bigger than what you see.
- **Depth step:** how far a surface sits above the page. Step 0 is the page itself.
- **Hairline:** a 1 px border. On a black page it is often the only edge a surface has.
- **Coarse pointer:** a finger or other imprecise input. CSS detects it with `@media (pointer: coarse)`.
- **Glass:** a translucent, blurred surface. In this library it is opt-in.
- **Scrim:** the dim layer behind a dialog or sheet.
- **ui-sdk:** the behaviour library the components are built on (`@ui-sdk/core`, `packages/ui/package.json:144`). It handles popups, focus and the keyboard.
- **Lane:** a team area that owns a set of paths: shared, web or native (`docs/agents/LANES.md:13`).
- **px and pt:** a CSS pixel (px) and an Apple or React Native point (pt) are both device-independent units. 44 px on the web and 44 pt on a phone are the same size to the eye.
- **WCAG levels:** WCAG has three levels, A, AA and AAA. The library must meet AA. AAA is the strictest and is a target here, not a requirement.
- **Apple HIG:** Apple's Human Interface Guidelines, its design rules for iOS and visionOS.
- **Library lock:** one versioned, frozen release of the Penpot design libraries.

## 1. Why

Touch, AR and spatial interfaces can't rely on hover, a fine pointer or colour to show what you can act on. The aim: **anyone can tell what is interactive and what is not**, on every input, through depth, shape and focus. Mouse and keyboard keep working exactly as today.

We set this in the tokens and in one behaviour contract now. Web, native and a later spatial renderer then read the same source, and no one retrofits every component later.

## 2. Owner decisions this RFC keeps

1. **Flat is the default; glass is opt-in.** A surface is a border plus `bg-card` or `bg-popover`, with no shadow, in light and in dark (`DESIGN.md:326`, `AGENTS.md:19`). Glass turns on only inside `data-glass="on"` (`DESIGN.md:354`, `DESIGN.md:388`).
2. **Dark is pure black.** `--background`, `--card`, `--popover` and `--muted` are `#000` in dark (`packages/design/tokens.json:12`, `:24`, `:36`, `:72`; `DESIGN.md:97`). A hairline `--border` (`#262626`, `tokens.json:156`) gives a surface its edge, and `packages/ui/src/components/black-surface-borders.test.ts:7` guards it.

Depth in this RFC never adds a default shadow and never lifts a dark surface off `#000` unless the review answers Q1 that way.

## 3. What exists today

| Area | Today on `main` | Gap for spatial |
| --- | --- | --- |
| Depth steps | `depth.z-0` to `z-4`. Each has an `offset` (0, 2, 8, 16, 32 px), a `shadow` and a glass `tint` (`tokens.json:719`). They are CSS variables such as `--depth-z-1-offset` (`packages/ui/themes/default.css:95`). | No step says which border or surface fill it uses. Nothing names what each step is for, except the token role text. |
| Shadows | `shadow.raised`, `shadow.overlay` and `shadow.floating` are empty in both modes (`tokens.json:509`), so they render `0 0 #0000` (`default.css:86`). The Tailwind `shadow-*` classes read them (`packages/ui/src/tailwind-preset.ts:44`). | None: flat is the decision. A theme that wants shadows sets these three tokens. |
| Old elevation | `elevation.none/sm/md/lg` still hold black-alpha shadows (`tokens.json:502`). The web CSS and the Tailwind preset no longer read them (the preset reads `shadow.*`, `tailwind-preset.ts:46`), and Penpot does not get them (`packages/design/scripts/lock2-tokens.test.mjs:303`). They are public API: `@vllnt/ui-core` exports them in `designTokens` (`packages/ui-core/src/generated/design-tokens.ts:508`, re-exported from `packages/ui-core/src/index.ts:7`). | Two shadow scales: `elevation.*` (old values) next to `shadow.*` (the flat default). |
| Hover and selected fill | `--secondary` (`#262626` in dark, `tokens.json:60`) is the hover and selected fill. `--muted` is black in dark, so fills moved off it (`packages/ui/src/components/muted-state-feedback.test.ts:15`). The focus ring uses `--ring` (`tokens.json:168`; `DESIGN.md:508`). | No single state set. No "static surfaces never respond" rule. Gaze is not modelled. |
| Targets | Web themes set `--target-min` from `size.target.pointer` (24 px), `touch` (44 px) or `spatial` (60 px). Root `data-input` takes precedence over automatic coarse-pointer detection. Buttons, toggles, switches, slider thumbs, action links and toast actions use a transparent hit box. Dense controls keep a 24 px minimum, while form fields and edge-to-edge tabs and segments grow visibly. The legacy `--size-control-xs` height is 32 px in pointer mode and 44 px in touch and spatial modes. See [Touch targets](../../DESIGN.md#touch-targets). | Dense targets retain the pointer minimum while the density question in §7 is open. |
| Motion | `motion.duration.fast/base/slow` (100, 200, 300 ms) and `motion.easing.enter/exit/layout` (`tokens.json:746`). | No press or raise tokens. |
| Exit animations | Overlays play their exit on `data-[closed]:` classes. ui-sdk writes `data-closed` one frame before React writes `data-state="closed"`, so a `data-[state=closed]:` class misses the exit (`packages/ui/CHANGELOG.md:657`). `packages/ui/src/lib/overlay-exit-classes.test.ts:10` checks that those classes compile. | None. New motion must follow the same rule. |
| Reduced motion | One rule in `packages/ui/styles.css:922` finishes `animate-in`, `animate-out`, `transition`, `transition-all`, `transition-transform` and `transition-[...]` at once. Colour, opacity and shadow transitions are left alone. `packages/ui/src/lib/reduced-motion.test.tsx:21` tests it. `LiquidGlass` stops its sheen (`atoms/liquid-glass/liquid-glass.tsx:43`) and `TiltCard` stays flat (`atoms/tilt-card/tilt-card.tsx:50`). | Motion driven by script is not covered. `Globe3D` rotates in its `useAutoRotation` hook (`organisms/globe-3d/globe-3d.tsx:389`), by `requestAnimationFrame` (`globe-3d.tsx:407`, `:409`), with `autoRotate` on by default (`globe-3d.tsx:583`), and does not check reduced motion. |
| Reduced transparency | Inside a glass scope, CSS swaps glass for solid under `prefers-reduced-transparency: reduce`, `prefers-contrast: more` and `forced-colors: active` (`packages/ui/themes/default.css:291`, `packages/ui/styles.css:320`; `DESIGN.md:401`). Outside a glass scope everything is already solid. Native turns its glass off on iOS Reduce Transparency (`packages/ui-native/src/theme/glass-availability.tsx:62`). | None for web and native. A spatial renderer must do the same. |
| Texture | `opacity.grain` and `opacity.contact` set a Surface grain and contact-shadow layer (`tokens.json:493`, `:497`). Nothing draws either unless it opts in (`DESIGN.md:347`). | The contact shadow is a depth cue tied to no step. |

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
| `border` (**new**) | `--border` for `z-0` to `z-2`; a brighter step for `z-3` and `z-4` (Q1) | border colour | a light edge |
| `surface` (**new**) | The existing fill of the step: `--background` for `z-0`, `--card` for `z-1`, `--popover` for `z-2` to `z-4`. Today these are `#fff` in light and `#000` in dark (`tokens.json:12`, `:24`, `:36`), so every step has the same fill by default. Whether any step gets its own fill is Q1. | background colour | the surface colour |
| `shadow` (exists) | `shadow.raised/overlay/floating`, empty by default | `elevation` and iOS shadow props, from the same token (`packages/design/scripts/generate-tokens.mjs:956`) | none: depth is physical |
| `offset` (exists) | not drawn | not drawn | the z-offset: 0, 2, 8, 16, 32 (Q2) |
| `tint` (exists) | glass opacity, used only inside a glass scope | glass opacity, used only when glass is on | how see-through the surface is |

Rules:

- **Flat and pure black hold.** On web, depth is the hairline. The `surface` field exists so a theme, or the answer to Q1, can give a step its own fill. There is no shadow unless a theme sets the `shadow.*` tokens.
- **`elevation.*` is deprecated, not removed.** In 0.5.0 its role text says it is deprecated, and a CHANGELOG `Deprecated` entry carries the migration note. The values do not change.
  - **Window:** it stays in `tokens.json` and in the `@vllnt/ui-core` `designTokens` export for every 0.x release, and leaves no earlier than the next major. That release lists the removal under `Breaking`, with the same note. This is the written deprecation window that `AGENTS.md:51` asks for.
  - **Migration note:** read `shadow.raised` in place of `elevation.sm`, and `shadow.overlay` in place of `elevation.md` and `elevation.lg`. This is the mapping the Tailwind preset already uses (`tailwind-preset.ts:46`). `shadow.*` holds one value per mode and is empty in the flat default; an app that wants the old look copies the old `elevation` value into its own theme.
- **Contact shadow.** `opacity.contact` belongs to `z-1`. When a component turns it on, it is the light-mode raise cue under a control.
- **Glass is a material, not a step.** A step's `tint` applies only inside `data-glass="on"`. Under reduced transparency the step stays, the glass goes (§3, Reduced transparency).

### 4.2 The affordance contract

Every interactive component uses **one state set**, driven by tokens.

| State | Trigger | Web | Notes |
| --- | --- | --- | --- |
| `rest` | none | `z-1`: hairline and shape (`radius.control`) | Recognisable at rest, without colour |
| `hover` / `gaze` | pointer hover, or gaze | the `--secondary` fill; a surface that floats goes up one step | Gaze uses the hover tokens |
| `focus-visible` | keyboard or switch focus | `--ring` ring, 2 px plus offset, never removed | Already required (`DESIGN.md:508`) |
| `pressed` | pointer down, tap, pinch | back to `z-0`, hairline kept, scale 0.98, `motion.press` | No layout shift. 0.98 is inside the ±2% limit (`DESIGN.md:450`) |
| `selected` | `aria-selected`, `aria-pressed`, `data-state=on` | `--secondary` fill plus a mark that is not colour: check, dot, weight or underline | Never colour only (`DESIGN.md:511`) |
| `disabled` | `disabled` or `aria-disabled` | flat at `z-0`, 50% opacity, no hover | |

Where it is written down: #727 adds a contract per component in `@vllnt/ui-core`, with a `states` list (disabled, loading, selected and so on). Each component records there which of these states it supports. `loading` comes from that list; this RFC adds no visual rule for it.

Six rules:

1. **Recognisable without colour.** An interactive element differs from static content by its hairline, shape and focus ring. This is WCAG 1.4.1.
2. **Static surfaces never respond.** A `z-0` surface (Card, Section, Panel) does not change on hover, unless the whole surface is the action. Then it follows the contract (Q4).
3. **Nothing is hover-only.** Every tooltip, hover card or hover detail also opens on `focus-visible` and on long-press. This is WCAG 1.4.13. Today no test checks the focus path of `Tooltip` or `HoverCard`.
4. **Every action has a key.** An intent is an input, not a feature. It calls the function a key calls. A component never ships an action that only a gesture or a voice can do. This is WCAG 2.1.1.
5. **Gaze never activates.** Gaze highlights, with the hover tokens. Activation needs a key, a pinch, a spoken command, a press or an agent. A long look is not consent.
6. **Danger needs two.** An `activate` intent from voice, a gesture or an agent, on a `tone="danger"` item, first moves focus to the item and announces it. A second `activate` on the same item within 5 seconds runs it. An intent never skips a confirmation the host asks for.

The four intents and the keys that run the same action. `intentKeys` in `@vllnt/ui-core/spatial` holds the same table.

| Intent | Keys |
| --- | --- |
| `activate` | Enter, Space |
| `dismiss` | Escape |
| `next` | ArrowDown, ArrowRight |
| `previous` | ArrowUp, ArrowLeft |

Each rule gets a test whose failure message names the fix, like `muted-state-feedback.test.ts:15` does:

- **A1:** a `hover:` class on a component with no interactive role or element fails.
- **A2:** a Tooltip or HoverCard trigger with no focus path fails.
- **A3:** an interactive component with no `focus-visible` style fails.
- **A4:** a component whose contract lists `intents` fails unless each intent has the same effect (the same callback log) as its key. The message names the missing action. The contract format accepts the `intents` field now; the test lands with the first component that lists one.
- **A5:** a `tone="danger"` item runs only on the second intent.

### 4.3 Input-agnostic targets

The sizes stay 24, 44 and 60. Code agrees: 44 is today's `size.target.min` (`tokens.json:485`), and 24 is Penpot's compact density (`DESIGN.md:543`).

| Token | Value | Source |
| --- | --- | --- |
| `size.target.pointer` | 24 px | WCAG 2.2 SC 2.5.8, the minimum for pointer input |
| `size.target.touch` | 44 pt (2.75rem) | Apple HIG and WCAG 2.2 SC 2.5.5 (level AAA). Today's `size.target.min` becomes an alias of it. |
| `size.target.spatial` | 60 pt | Apple visionOS guidance for gaze targets |

**Input mode.** The root can carry `data-input="pointer" | "touch" | "spatial"`. With no attribute, `(pointer: coarse)` means `touch` and anything else means `pointer`. An attribute wins. `spatial` is only ever set by hand. The mode sets `--target-min` to 24 px, 44 px or 60 px. The legacy `h-control-xs` utility reads `--size-control-xs`, which is 32 px in pointer mode and 44 px in touch and spatial modes. Padding and gap tokens stay the same. Q3 covers spacing in dense groups.

**Hit areas and visible sizes.** Controls with room around them can use a transparent `::after` to reach `--target-min` while keeping their visible size and layout. Text fields and edge-to-edge tabs and segments use the target minimum for visible dimensions and can reach 60 px in spatial mode. Breakpoints are independent of input mode. See [Touch targets](../../DESIGN.md#touch-targets).

**Native.** ui-core exports the three tokens. `@vllnt/ui-native` uses `touch` by default and reads it in place of its local 44 (`interaction-state.ts:71`). A future spatial renderer uses `spatial`.

**Ring layouts.** `polarRadius` in `@vllnt/ui-core/spatial` treats each item as a circle of diameter `targetMin`. Neighbour centres sit `targetMin + gap` apart, so the circles never overlap and `gap` is the space between their edges, the spacing circle of WCAG 2.5.8. The browser spec for a ring (S2) therefore measures the distance between circles, not the overlap of bounding boxes. The square boxes of round items can overlap at the corners and still pass.

### 4.4 Motion

| Token | Value | Use |
| --- | --- | --- |
| `motion.press` | `duration.fast` (100 ms), `easing.enter` (ease-out) | Pressed sink: scale 0.98, down one step |
| `motion.raise` | `duration.base` (200 ms), `easing.enter` (ease-out) | Hover or gaze raise, overlay entry |

Both use ease-out, as the `DESIGN.md` motion table already says for a button press and for hover (`DESIGN.md:454`, `:455`). `DESIGN.md` does not change. An earlier draft used `easing.exit` (ease-in) for the press; that is dropped.

- **Exits use `data-closed`.** An exit that uses `motion.raise` in reverse is written as a `data-[closed]:` class, as the overlays do today (`CHANGELOG.md:657`). On `main`, 13 component files use `data-[closed]:` and none uses `data-[state=closed]:`. `overlay-exit-classes.test.ts` only checks that the classes compile, so a new test fails any `data-[state=closed]:` class in `packages/ui/src/components`.
- **Reduced motion keeps today's rule.** The CSS rule in `styles.css:922` already finishes `transition-transform` at once, so no `motion-reduce:` class is needed for these tokens. The proposal adds one thing: under reduced motion the press also drops its scale, so nothing moves. The state still shows through the fill, hairline and ring. A test in the style of `reduced-motion.test.tsx` fails any component whose press scale has no reduced-motion override.
- **Motion that starts by itself checks the setting.** This means motion from script that runs without user input: auto-rotation, auto-play, loops. Such a component reads `usePrefersReducedMotion` (`packages/ui/src/lib/use-prefers-reduced-motion.ts`) and stops or holds still. Motion the user drives is out of this rule: a pointer that is followed, a focus or scroll timing, playback the user starts.
  - **Loaders slow down instead.** A loading indicator's motion is its feedback, so under reduced motion it may keep moving, slower (for example 1.5 times), instead of stopping, as `Spinner` does (`data-motion="essential"`, `packages/ui/src/components/atoms/spinner/spinner.tsx`). It still reads the hook.
  - **Check:** a test lists every component that calls `requestAnimationFrame`, `setInterval` or `setTimeout` in one of two explicit lists, "starts by itself" or "user-driven". Each "starts by itself" entry must read the hook. A new call in a component on neither list fails, with a message that names both lists.
  - **Known gap:** `Globe3D` auto-rotation (§3). Other components on the first list are checked when the list is built in the web lane; this RFC does not check them.

### 4.5 Penpot

The depth fields (§4.1) and the target tokens (§4.3) go into the shared core set of the three libraries, and the states are bound on the Atoms controls. They ship as one library lock, after this RFC is accepted and the code tokens merge. Penpot names equal code names.

## 5. Lanes and order

1. **This RFC:** reviewed on #622. Changes are folded back in, then it merges as docs.
2. **Shared lane** (one `tokens:` PR): add `border` and `surface` to `depth.z-*`, add `size.target.{pointer,touch,spatial}` and `motion.{press,raise}` to `tokens.json`, deprecate `elevation.*` (role text, CHANGELOG note), and regenerate the outputs, including the ui-core export and the native token maps.
3. **Web lane:** the `data-input` mechanism in the theme CSS, the A1 to A3 tests, the motion tests (§4.4) and the `elevation` test, then component adoption in waves, atoms first. Fix `Globe3D` reduced motion in the first wave.
4. **Native lane:** every foundation component follows §4.2 (states, nothing hover-only) and §4.3 (`touch` targets). It keeps its local 44 until step 2 merges, then reads the token.
5. **Penpot:** §4.5, after step 2.

## 6. Definition of done for 0.5.0 (runnable checks)

| # | Check |
| --- | --- |
| S1 | `pnpm tokens:check` passes, and `tokens.json` has `border` and `surface` on `depth.z-0` to `z-4`, the three target tokens, the two motion tokens, and a role on `elevation.*` that says it is deprecated |
| S2 | The ui-core unit tests assert the exported depth, target and motion values, and that native maps each step's shadow to `elevation` |
| S3 | These tests pass on `packages/ui`, and each one is shown to fail on a planted mistake: A1, A2, A3; the self-starting motion lists; no `data-[state=closed]:` exit class; the press scale drops under reduced motion; nothing in `packages/ui` (source, themes, preset) reads `elevation` |
| S4 | A Playwright check at `data-input=pointer`, `touch` and `spatial` measures every interactive atom's hit area: at least 24, 44 or 60 px. Static content has the same size, and gaps the same width, in all three modes |
| S5 | Storybook axe shows 0 WCAG 2.2 AA violations, with 2.5.8 and 1.4.13 included |
| S6 | Native: the `ui-native` tests assert targets of at least 44 pt, and focus and long-press paths, on the foundation components |

## 7. Open questions for review

1. **Surface steps.** Should any step get its own fill? In dark, `z-2` to `z-4` could step to `#0a0a0a` or `#111`; in light, `z-0` could step to `#fafafa` (today's light `--sidebar`, `tokens.json:174`) so white `z-1` controls stand off the page. The proposal is no fill step in either mode: hairline only, with `z-3` and `z-4` on a `#3a3a3a` hairline in dark. That keeps flat and "dark is pure black" literal.
2. **Spatial offsets.** Do the existing offsets (0, 2, 8, 16, 32) become the spatial z-offset in points, or are they web-only and spatial gets its own values when a renderer exists?
3. **Density.** Owner decision (2026-12-09): `Rating` and `Tag` keep their dense 24 px targets in pointer, touch and spatial modes. The owner accepted the [spacing workaround](../../DESIGN.md) from [#1216](https://github.com/vllnt/ui/pull/1216) for the six pointer-mode cases where a Checkbox precedes a Button. The follow-up cases ([#1213](https://github.com/vllnt/ui/issues/1213), [#1218](https://github.com/vllnt/ui/issues/1218)) are deferred out of `0.5.0`.
4. **Whole-surface actions.** May a card that is one link raise on hover (the rule 2 exception), or must it use an explicit inner action?
5. **Grain.** Is the Surface grain part of `z-1` in spatial (a material texture), or web-only?
