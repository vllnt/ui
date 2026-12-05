---
type: Added
---
- **`/components/native`, an indexable native catalog** (#853) - the registry
  site lists the components that have a React Native version at
  `/components/native` and `/fr/components/native`, with its own heading,
  intro, social card and markdown twin. The page is in the sitemap for both
  locales and is its own canonical, with en and fr hreflang. The
  `/components?platform=native` filter shows the same list and now names
  `/components/native` as its canonical; llms.txt links the new URL. The old
  `/native` and `/fr/native` bookmarks 308 straight to the new URL (#904), and
  the catalog's "Native" filter, the footer and the home page link it.
