---
type: Changed
---
- **Five link components go through the adapter** (#737) - `Breadcrumb`,
  `ContentCard` (`BlogCard`), `Pagination`, `SiteFooter` and `ProfileSection`
  no longer import `next/link` or `next/image`. They render links through
  `AdapterLink` and the profile image through `AdapterImage`, and the
  `Breadcrumb` `linkComponent` now defaults to `AdapterLink`. Under
  `NextAdapter` they keep Next.js navigation, prefetch and image optimization.
  With no provider, links are plain anchors and the profile image is a plain
  `<img>`, so a Next.js app wraps its root layout in `NextAdapter` to keep
  them. Props and link markup are unchanged.
