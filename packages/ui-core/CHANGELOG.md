# Changelog

All notable changes to `@vllnt/ui-core` are documented in this file.

## [Unreleased]

## [0.1.0] - 2026-12-16

### Breaking

- `component-contracts.json` and `componentContracts` use the new contract
  format (version 0.2.0): each component has a `name`, `description`,
  `platforms` and `props`, plus optional `states`, `accessibility` and
  `parts`. Variants, sizes, levels, tones and weights moved to enum props, so
  `components.button.variants` is now `components.button.props.variant.values`,
  and Card `parts` is an object keyed by part name. The derived types
  (`ButtonVariant`, `ButtonSize`, `BadgeVariant`, `CardPart`, `HeadingLevel`,
  `TextSize`, `TextTone`, `TextWeight`) keep their names and values.

### Changed

- `reduceAgentUiEvent` rejections say what to fix. Each error message names the
  field, the value it received, the valid values and the next step, for example
  `event.seq is 3 but snapshot.lastSeq is 1, so the next event must have seq 2.
  Fold the skipped events in order first.` The `code` values do not change.
- The `code` of a rejected `FoldResult` is typed as `AgentUiFoldErrorCode`
  instead of `string`. It stays assignable to `AgentUiProblem`.

- `validateComponentContracts` words each problem as one sentence with the path,
  the value received and what to use next, for example
  `components.button.props.size.default is "huge"; use one of "sm", "md", "lg".`
  An unknown key lists the keys that exist, a wrong `platforms` key lists the
  platforms, and a wrong intent lists the intents. A platform prop that restates
  a shared prop says which type, values or default to use. The list still has
  one entry per problem, an empty list still means a valid file, and the same
  inputs are rejected as before. Text and names longer than 60 characters are
  cut and end in `…`, so a value of any length cannot flood a message; the value
  or unknown field name shown in a `validateSceneSpec` message is cut the same
  way.

- `polarAngles` and `polarRadius` throw a `RangeError` that names the field, the
  value it received and what to use, for example `polarAngles input.sweep is 0;
  use a number from -360 to 360 other than 0.` The old text was `Ring input out
  of range.` for every input. The error is still a `RangeError`. One input
  changes: a negative `polarRadius` `targetMin` now throws even when a positive
  `gap` made `targetMin + gap` 0 or more, so the message names `targetMin`
  instead of a sum with a gap the caller never passed. A `gap` that makes the
  sum negative or not finite still throws, naming the sum.
- `validateSceneSpec` words each problem as one sentence with the path, the value
  received and what to use, for example `nodes[0].kind is "window"; use one of
  hud, label, panel.` An unknown key lists the keys that exist. The list still
  has one entry per problem, and an empty list still means a valid scene.

- The dark `nativeTokens` and `tamaguiTokens` surfaces are pure black, as on the
  web: `background`, `card` and `popover` are `#000000` (were `#050505` and
  `#0a0a0a`), and the dark depth steps and solid glass tints follow. `muted`
  stays `#262626`, so tracks and skeletons stay visible (#622).

- Document Button's web slot, disabled state, and native form behavior in the shared contract.

- The Heading contract records a default level of 2 and describes the
  independent web size override (#740).

- README documents the install command.

- Core type weights follow the Penpot library: `fontWeight.caption` is 400
  (was 500) and `fontWeight.label` is 500 (was 600), in `designTokens`,
  `nativeTokens`, `tamaguiTokens` and the PaaS product theme, which uses the
  core weights. The Maia theme keeps its own 500 and 600.

- The PaaS product theme's dark `card`, `popover` and `muted` are now
  `#000000` (`productThemes.paas` and `tamaguiThemes.paas_dark`), following
  the web's pure-black dark surfaces. The dark `nativeTokens` and
  `tamaguiTokens` `background`, `card` and `popover` are `#000000` too, and
  their `muted` stays `#262626`.

### Added

- `tokens.json` and `designTokens` gain `typography.scales`, which holds the
  marketing type scale: a `viewport` range from 390 to 1280, a `lineHeight` of
  1.2, a heading `fontWeight` of 600 and a `min` and `max` rem size for
  `display` and `h1` to `h4`. `@vllnt/ui` draws it with
  `data-type-scale="marketing"`. The core `typography.scale` is unchanged, and
  the Penpot and native outputs still read only that core scale.

- `@vllnt/ui-core/agent` exports `AgentUiFoldErrorCode` (the `code` of a
  rejected fold) and the part types `AgentUiToolPart`, `AgentUiTextPart`,
  `AgentUiSourceDetails`, `AgentUiToolFailure` and `AgentUiTerminalStatus`, so
  callers no longer rebuild them with `Extract<>`.

- `@vllnt/ui-core` exports `inputIntents`, the list `activate`, `dismiss`,
  `next` and `previous`, next to the `InputIntentName` type it already
  exported. A tool that checks the `intents` of a component contract can read
  the valid names from the root entry. Before, it had to import `./spatial`
  for them. `./spatial` still exports the same list.

- `@vllnt/ui-core/list` holds two pure helpers that `@vllnt/ui` and
  `@vllnt/ui-native` each carry their own copy of today. `keyByOccurrence` keys
  items that have no id and may repeat. `rovingTarget` picks the index a key
  press moves focus to in a roving-focus group: arrows of the `next` and
  `previous` intents, Home and End, and PageUp and PageDown with `pageStep`.
  It returns the focused index when a key applies but focus stays, so a
  renderer still calls `preventDefault` at an edge, and `undefined` only when
  the key does not apply. Home and End go to the first and last enabled item,
  also from a disabled focused item. A `pageStep` that is not a positive
  integer throws a `RangeError` that names the value received. Nothing imports
  the subpath yet, so no bundle grows.

- `Material` (`"glass" | "solid"`) is exported once. A type test locks it to the
  `material` values of the new `glass-card` and `glass-panel` contracts.
  `@vllnt/ui-native` imports it from here instead of declaring its own.
- `createNativeTheme` takes a `glass` override, typed `NativeGlassOverride`, to
  tune the glass tokens, for example
  `createNativeTheme("light", { glass: { tint: { top: "#ffffffcc" } } })`.
  `glass.solid` tunes the opaque fallback. Without a `glass` override,
  `theme.glass` is still the generated tokens, and `undefined` values keep the
  default like every other override.
- The `glass-card` and `glass-panel` contracts describe the web `GlassCard` and
  `GlassPanel`: a `material` prop with the values `glass` and `solid`, default
  `glass`.
- The `orbital-menu` contract describes `OrbitalMenu` and `OrbitalMenuItem` on
  web and native: a required `label` that names the toolbar, a `hubLabel` for
  the text on the hub and a `startAngle` in degrees clockwise from the top
  (default 0), the `danger-pending` and `pressed` states, the `toolbar` role,
  the `activate`, `dismiss`, `next` and `previous` intents, and the two parts.
  It is in `component-contracts.json` and `componentContracts`.

- `@vllnt/ui-core/package.json` resolves, so a tool or an agent can read the
  installed version. Before, Node refused it with `ERR_PACKAGE_PATH_NOT_EXPORTED`
  because the `exports` map did not list it.
- `@vllnt/ui-core/tokens.schema.json` and `@vllnt/ui-core/contracts.schema.json`
  serve the two JSON Schemas the package already ships, next to `tokens.json`
  and `contracts.json`.

- `@vllnt/ui-core/ring` holds the ring layout (`polarAngles`, `polarRadius` and
  `MAX_ITEMS_PER_RING`) and `@vllnt/ui-core/intent-target` holds
  `normalizeIntentTarget`. Each loads without the voice matcher or the intent
  provider, so a bundler that does not tree-shake (Metro) loads less. The
  functions are the same ones: `@vllnt/ui-core/spatial` still exports all four
  names, so existing imports keep working.

- `@vllnt/ui-core/theme` subpath (issue #993). It exports `createNativeTheme`,
  `lightTheme`, `darkTheme` and their types, and loads only the native
  token groups the theme reads (color, glass, motion, radius, spacing,
  typography), which now live in their own generated module. The `depth` and
  `target` groups and the `nativeTokens` object stay in the root entry, so
  Metro, which does not tree-shake, ships 8.8 KB of ui-core for the theme
  instead of 12.4 KB. The root entry is unchanged and keeps every export with
  the same values.

- Spatial tokens (issue #846). `designTokens` has a `border` and a `surface`
  on each depth step `z-0` to `z-4` (roles base, raised, overlay, floating,
  modal), the colour `color.border-strong`, the target sizes
  `size.target.pointer`, `touch` and `spatial` (24, 44, 60), and
  `motion.press` and `motion.raise`, and a `deprecated` map of token path to
  deprecation note. `size.target.min` keeps its value (2.75rem, 44) and equals
  `size.target.touch`. Existing keys keep their shape. `nativeTokens` gains
  `depth.light` / `depth.dark` (border and surface colours, offset in points,
  the shadow as React Native shadow props with an Android `elevation`, glass
  tint), `target` in points (`min`, `pointer`, `touch`, `spatial`) and
  `motion.press` / `motion.raise` (`duration` in ms and `easing`).

- The Badge contract lists every Badge prop: `border`, `dot`, `size` and
  `tone` join `variant`, with the values both renderers already take, and
  web lists the span attributes it forwards. `BadgeVariant` is unchanged.

- The component contract format: `ComponentContract`, `ComponentContracts`
  and its parts (`ContractProperty`, `ContractPlatform`, `ContractAccessibility`,
  and so on), documented in the README and described by
  `component-contracts.schema.json`.
- `validateComponentContracts(value)`: checks a parsed contracts file and
  returns every problem as a sentence, with no dependency. Beyond the JSON
  Schema, it rejects an enum default outside its values, and a platform prop
  that restates a shared prop but changes its type, drops a shared value or
  changes its default.
- `ContractDrift`, `ContractPropsFor`, `ContractPlatformValue` and
  `ContractPropertyValue`: types a renderer uses in a type test to prove its
  component props match a contract. A platform's enum values are its own plus
  the shared ones.
- The full Button contract: purpose, shared props, web-only (`asChild`,
  `icon-lg`, `unstyled`) and native-only (`textStyle`, text `children`)
  props, states, and the required accessible name.

- `llms.txt` in the tarball: an index of the README, tokens, contracts and
  changelog for agents reading `node_modules/@vllnt/ui-core/`. Written at pack time.

- `nativeTokens.glass`: the glass material per color scheme, generated from
  `packages/design/tokens.json`. It holds the tint steps, hairline,
  `mutedForeground`, `input` and `foreground` text roles, blur radii and the
  `glass` and `glassFloating` shadows as React Native shadow props with an
  Android `elevation`. `glass.solid` is the same surface with glass off
  (opaque Card color, no blur). `NativeTheme` carries it as `theme.glass`, and
  `NativeGlassTokens` and `NativeShadow` are exported.

- `@vllnt/ui-core/agent` exports the V1 event contract and an immutable reducer
  for replaying streamed messages, tool calls and results, shared JSON state,
  and acknowledged interrupts. The subpath has no runtime dependencies.

- A component contract can list the input `intents` that run its actions as a
  key does (`activate`, `dismiss`, `next`, `previous`).
  `component-contracts.schema.json` and `validateComponentContracts` accept the
  field. An unknown name, a repeated name, an empty list or a value that is not
  a list is rejected, and the message for an unknown name lists the valid ones
  (#680).

- The `InputIntentName` type is exported from the root and from `./scene`, as
  it already is from `./spatial` (#680).

- `@vllnt/ui-core/spatial` adds spatial input and layout helpers with zero
  runtime dependencies: intent types and `intentKeys`, `gestureToIntent`, a
  fail-closed `matchVoiceIntent`, `normalizeIntentTarget`, a manual intent
  provider, `polarAngles` and `polarRadius` for round items (#680).

- `@vllnt/ui-core/scene` adds the scene description an agent streams, with
  zero runtime dependencies: scene types, `depthOffset`, `sortByDepth` and
  `validateSceneSpec`, which rejects unknown keys, repeated intents and arrays
  with holes (#680).

- `@vllnt/ui-core/agent` exports `StreamedProps`, tool and text display data
  projections, and their readonly lists of progressively available keys.

- Initial platform-neutral token, theme, platform metadata, and portable component contracts.

- `productThemes`: the Maia and PaaS themes (colors per mode, fonts, type
  scale, radius, default mode), generated from `packages/design/tokens.json`.
- `tamaguiTokens` and `tamaguiThemes`: plain objects in the shape Tamagui takes
  for `createTokens` and `createTamagui({ themes })`, with themes keyed
  `<theme>_<mode>`. No Tamagui dependency.
- Core tokens `success`, `warning`, `info` (with foregrounds), `diffAdded`,
  `diffRemoved`, spacing `5` and `10`, radius `xl`, and a `label` type step.

### Deprecated

- `designTokens.elevation` (issue #846): the steps keep their string values;
  `designTokens.deprecated["elevation.<step>"]` says each is deprecated. Read
  `shadow.raised` in place of `elevation.sm`, and `shadow.overlay` in place of
  `elevation.md` and `elevation.lg`. It stays for every 0.x release and leaves
  no earlier than the next major.

### Fixed

- `validateComponentContracts` words a blank name, description, role or
  `inherits` as `<path> is "  "; use text that is not blank.` It said `non-empty
  text`, but the check also rejects text that is only spaces. A blank enum value
  now reads `<path>.values[0] is "  "; use a number or text that is not blank.`
  It said `strings or numbers`. The same inputs are rejected as before, and the
  JSON Schema agrees.

- `glass.mutedForeground` and `glass.input` hold 4.5:1 and 3:1 on the regular
  and the dense tint over a white, a grey and a black backdrop. The regular
  tint failed: 4.11:1 and 2.78:1 on light over black, 4.18:1 and 2.46:1 on
  dark over white. Light is now `#393939` and `#535353`, dark `#dddddd` and
  `#b6b6b6` (`color.glass-muted-foreground`, `color.glass-input`; #622).

- `createNativeTheme` keeps the default token when an override value is `undefined` instead of erasing it, and reports `colorScheme: "light"` for any scheme other than `"dark"` instead of echoing an invalid value.
