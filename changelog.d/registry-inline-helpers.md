---
type: Fixed
---
- **Registry items install their own small helpers** (#1194). Items copy
  missing focus-ring, hit-area, and label helpers alongside the component.
  Items that need newer framework or theme APIs request `@vllnt/ui@canary`
  until those APIs ship in a stable release.
