---
type: Changed
---
- **Four path-reading components go through the adapter** (#737) -
  `LangProvider`, `CategoryFilter`, `Sidebar` and `NavbarSaas` no longer
  import `next/link` or `next/navigation`. They read the current path with the
  adapter's `usePathname` and render links through `AdapterLink`. Under
  `NextAdapter` their markup is unchanged. With no provider, links are plain
  anchors without router prefetching. The server renders no current page:
  `NavbarSaas` and `Sidebar` omit `aria-current` and use inactive link styles;
  `CategoryFilter` renders every category as an unselected, linked badge;
  and `Sidebar` shows the family list instead of the active family's back
  button, heading and items. An explicit `Sidebar` `pathname` or item
  `current` still overrides the URL. Right after hydration they take the path
  from the browser URL, so the page hydrates without a mismatch. `LangProvider` sets
  its default language first, then the URL's. A Next.js app without
  `NextAdapter` used to get the current page in its server HTML and now gets
  it only after hydration, so wrap the root layout in `NextAdapter` to keep
  it. `CategoryFilter` used to throw outside a Next.js router and now renders.
  Props are unchanged.
