---
type: Fixed
---
- **Packed component docs list only types you can import** (#912) - the
  `## Type Definitions` of `docs/components/*.md` no longer show internal
  helpers (layout geometry, props of private parts), and each type appears
  under the name its subpath exports (`ShareDialogPlatform`,
  `ProgressCardProgress`). Type blocks keep the comments written in the source
  (`pricing` on `ModelInfo` is per 1M tokens again).
- **`docs/llms.txt` describes every component in a sentence** (#912) - eight
  components (AreaChart, CookieConsent, Label, ShareDialog, SocialFAB,
  StaticCode, Switch, TruncatedText) were described by their import code.
