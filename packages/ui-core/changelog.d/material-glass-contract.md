---
type: Added
---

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
