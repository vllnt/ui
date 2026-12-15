---
type: Added
---
- **HoloPanel** (#679) is a titled panel for streamed or agent-made content.
  The title is the visible heading and the panel's name, `depth` lifts it by
  the offset of a depth role, and `phase` says loading, streaming, ready or
  error in a status region, so a screen reader hears the phase and not every
  streamed word. Panels nest, and `HOLO_MAX_GLASS_LAYERS` (3) caps the blurred
  layers of a stack: a fourth panel draws solid and warns in development. It
  turns solid with reduced transparency, more contrast, forced colours or
  `material="solid"`. `@vllnt/ui-native` ships the same props, and a native
  **GlassPanel**, the dense glass surface that `glass-panel` already had on the
  web.
