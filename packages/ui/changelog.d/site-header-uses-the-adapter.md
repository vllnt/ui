---
type: Changed
---
- **SiteHeader goes through the adapter** (#737) - `SiteHeader`, its network
  panel and its network switcher no longer import `next/link` or
  `next/navigation`. Internal navigation, brand, internal CTA and current
  network home links use `AdapterLink`; the pathname comes from the adapter.
  Under `NextAdapter`, server HTML and navigation stay unchanged. With no
  provider, those links are plain anchors: clicks reload the page and no
  router prefetching runs. With no provider and no `currentHref`, the pathname
  is `""` on the server and during the first hydration render, so only
  pathname-relative hrefs (`#…`, `?…`) can match and get `aria-current="page"`.
  Pass `currentHref` or wrap in `NextAdapter` for correct active states.
  After hydration, the pathname follows the browser URL without a mismatch.
  Network rows marked `current` keep `aria-current="true"`
  and still link home. External links, locale links, the no-script home link
  and props are unchanged. Next.js apps should wrap the root layout in
  `NextAdapter` from `@vllnt/ui/adapters/next` to keep client navigation and
  active navigation in server HTML.
