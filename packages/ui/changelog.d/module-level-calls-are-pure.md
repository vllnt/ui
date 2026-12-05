---
type: Changed
---
- **Narrow imports drop unused variant tables and contexts** (#1000) - every
  module-level `cva`, `createContext`, `memo` and `lazy` call is now marked
  `/* @__PURE__ */`, so a bundler drops the ones a consumer does not import.
  Importing one export of a module no longer keeps the module's other variant
  tables and contexts: `dotVariants` alone goes from 3.5 KB to 1.2 KB raw, and
  `Sheet` parts lose about 1.4 to 1.7 KB raw each. Importing every export is
  unchanged. No API or runtime change.
