---
type: Fixed
---

- **Docs pages read props from the type the component takes** (#1086) - the
  EraComparison page no longer lists the fields of `EraColumnProps` as its
  own props. It names `EraComparisonProps` and says it accepts all native
  `<section>` element props. 13 more pages whose props type has no fields of
  its own, such as Panel, Fieldset and ShinyButton, now name that type and say
  what it accepts.
