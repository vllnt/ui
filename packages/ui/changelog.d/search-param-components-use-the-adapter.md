---
type: Changed
---
- **SearchBar and ViewSwitcher navigate through the adapter** (#737) - They
  no longer import `next/navigation`. With `NextAdapter`, URLs, replace/push
  behavior, scroll options, server HTML, Suspense and the search-param client
  bailout stay unchanged. Both copy the read-only search params before editing.
  With no provider, they use browser history: `SearchBar` calls
  `window.history.replaceState` with the query-only URL and scrolls to the top;
  `ViewSwitcher` calls `window.history.pushState` with the pathname and query,
  without scrolling. These update `window.location` and notify adapter hooks;
  they do not load a new document or fetch router data. `SearchBar` with
  `onSearch` only calls that callback, without navigation. Server rendering
  outside Next.js now works instead of throwing for a missing router. Without
  a provider, the server and first hydration render use an empty pathname and
  query: `SearchBar` has an empty, enabled input; `ViewSwitcher` selects
  `defaultKey` or the first option. The browser URL is read after hydration,
  avoiding a mismatch. In a Next.js app without `NextAdapter`, query-dependent
  server HTML is therefore replaced by these defaults (and static rendering
  no longer suspends on Next's search params). Wrap the root layout in
  `NextAdapter` to retain the existing Next.js behavior. Props are unchanged.
