---
type: Added
---

- `@vllnt/ui-core/spatial` adds spatial input and layout helpers with zero
  runtime dependencies: intent types and `intentKeys`, `gestureToIntent`, a
  fail-closed `matchVoiceIntent`, `normalizeIntentTarget`, a manual intent
  provider, `polarAngles` and `polarRadius` for round items (#680).
- `@vllnt/ui-core/scene` adds the scene description an agent streams, with
  zero runtime dependencies: scene types, `depthOffset`, `sortByDepth` and
  `validateSceneSpec`, which rejects unknown keys, repeated intents and arrays
  with holes (#680).
