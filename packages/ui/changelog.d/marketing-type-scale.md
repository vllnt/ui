---
type: Added
---
- **Marketing type scale** (#672) - set `data-type-scale="marketing"` on the
  root element or on a wrapper to grow `Display` and `Heading` steps 1 to 4
  with the viewport, from 390px to 1280px wide. `Display` goes from 36px to
  60px, step 1 from 32px to 48px, step 2 from 26px to 36px, step 3 from 22px
  to 30px and step 4 from 20px to 24px. Line height is 1.2 and the heading
  weight is 600. The scale is generated from `typography.scales.marketing` in
  `tokens.json` and redeclares the core variables, so no component changes.
  Steps 5 and 6 and body text keep the app scale. Portals keep it only when the
  attribute is on a wrapper; on the root they scale too. An app without the
  attribute is unchanged. `styles.css` grows by 501 B, and the
  `@vllnt/ui-core` `tokens.json` and `designTokens` gain a `scales` entry.
