---
type: Added
---
- **`UIProvider` and `@vllnt/ui/adapters/next`** (#737) - a framework adapter
  for links, images and navigation. `UIProvider` takes an `adapter` with
  optional `Link`, `Image`, `usePathname`, `useSearchParams` and `useNavigate`;
  `AdapterLink`, `AdapterImage` and the `usePathname`, `useSearchParams` and
  `useNavigate` hooks read it. With no provider, links are plain anchors,
  images are lazy `<img>` elements and the hooks read the History API. A
  Next.js app wraps its root layout in `NextAdapter` from
  `@vllnt/ui/adapters/next`. Components still import `next/*`; follow-up
  changes move them to the adapter. No behaviour change yet.
