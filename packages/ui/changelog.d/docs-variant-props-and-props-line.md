---
type: Fixed
---

- **Docs pages name the variant props and the importable props type** (#1091) -
  20 pages whose props type adds `VariantProps<typeof …Variants>`, such as
  Item and ButtonGroup, now say they also accept those variant props, by name
  (`size` and `variant`). 17 pages with hand-written props tables, such as
  Breadcrumb, CodeBlock and CookieConsent, now name their props type
  (`Props: BreadcrumbProps`) above the table. Their prop descriptions do not
  change.
