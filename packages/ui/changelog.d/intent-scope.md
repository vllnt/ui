---
type: Added
---
- **IntentScope** and **useIntentTarget** (#680) bring intents from voice,
  gesture or agent providers to the components below the scope. A component
  registers what it does for `activate`, `dismiss`, `next` and `previous`, and
  each intent runs the code a key runs. The newest active target answers. An
  intent with a `target` label reaches a target that lists that label, matched
  after Unicode normalisation, and the scope reports `"ignored"` through
  `onIntent` when no target answers. Without a scope nothing listens, so a page
  that never mounts one pays nothing. The web package copies the intent types
  and `normalizeIntentTarget` from `@vllnt/ui-core/spatial`, because it ships
  without the core; a test runs both on every code point. `@vllnt/ui-native`
  ships the same two exports at `@vllnt/ui-native/intent-scope` and imports
  them from the core.
