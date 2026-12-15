# Changelog

All notable changes to `@vllnt/ui-core` are documented in this file.

## [Unreleased]

## [0.1.0] - Unreleased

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

- `glass.mutedForeground` and `glass.input` hold 4.5:1 and 3:1 on the regular
  and the dense tint over a white, a grey and a black backdrop. The regular
  tint failed: 4.11:1 and 2.78:1 on light over black, 4.18:1 and 2.46:1 on
  dark over white. Light is now `#393939` and `#535353`, dark `#dddddd` and
  `#b6b6b6` (`color.glass-muted-foreground`, `color.glass-input`; #622).

- `createNativeTheme` keeps the default token when an override value is `undefined` instead of erasing it, and reports `colorScheme: "light"` for any scheme other than `"dark"` instead of echoing an invalid value.
