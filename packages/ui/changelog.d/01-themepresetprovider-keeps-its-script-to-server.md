---
type: Changed
---
- **`ThemePresetProvider` keeps its script to server markup** (#929) - the
  inline restore script is server-rendered as before and kept through
  hydration, then dropped. A client-only render renders none: React never
  runs a script it creates on the client, and warned about it. No API change.
