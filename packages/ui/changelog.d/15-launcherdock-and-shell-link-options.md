---
type: Added
---
- **`LauncherDock`** (#875) - a centred floating launcher bar at the bottom
  of the screen ("Search… ⌘K") whose button calls `onOpen`; the app opens its
  own palette, such as `CommandDialog` with `fullScreenBelow`. It takes
  `label`, `onOpen`, `shortcut="mod+k"` (⌘K or Ctrl K, rendered after mount),
  `hideOnScroll` (window scroll, clamped against the iOS bounce) and
  `hideWhileEditing` (a `:has()` rule in `styles.css`; text fields inside a
  dialog, such as the palette, do not hide it), both `true` by default,
  `placement="all" | "below-desktop"` (a media query hides it at 1024 px and
  wider), `leading` and `trailing` slots and `material` (solid by default,
  `"glass"` opt-in). It clears the bottom safe area (needs `viewport-fit=cover`)
  and renders a spacer so it never covers the end of the page. Hidden by
  scrolling it is `inert`, hidden while editing it is `visibility: hidden`. `LauncherDockProps` and `LauncherDockPlacement` are exported, and
  `@vllnt/ui/launcher-dock` is its subpath. No new dependency.
- **Health on switcher rows** (#872) - a `NetworkSwitcherItem` takes
  `health`, the same `ShellHealth` (`{ label, tone }`) as a footer link, and
  shows a dot in the tone and the label after the status chip. `status` stays
  the launch stage and `health` is the live state, so a row can show both. The
  row's `aria-describedby` reads the description, the status, then the health;
  the link's name stays its label. A row without `health` renders as before.
- **Component definitions, piloted on Badge** (#738) - a component can be
  described once in `<id>.definition.ts`: plain data typed against its
  `@vllnt/ui-core` contract (story args, regression cases, docs sections).
  `pnpm -F @vllnt/ui definitions:generate` writes its stories, generated tests
  and docs page; `test:once` regenerates them in memory and fails on any
  difference, so a hand edit fails CI. Component code stays hand-written.
  `badge.contract.test-d.ts` checks Badge's props against its contract on web.
- **Health on footer links** (#871) - `SiteFooterLink` takes `health`, a
  `{ label, tone }` object, and shows a dot in the tone and the label after the
  link's text. The link's name stays its label; assistive tech reads the health
  label as the link's description through `aria-describedby`, with an id built
  from the column and the link's place. The label carries the meaning, not the
  colour. The `ShellHealth` type is exported from the root. A link without
  `health` renders the same markup as before.
- **`data-*` attributes and slots on shell links** (#770) - every anchor the
  shell draws (`SiteHeader`, `SiteHeaderStatic`, `SiteFooter`) now carries
  `data-shell-slot` (`bar`, `menu`, `cta`, `switcher` or `footer`), so a script
  can tell where a link sits. `SiteNavItem`, `SiteLocaleLink`, the header `cta`,
  `NetworkSwitcherItem` and `SiteFooterLink` take an optional `data` object of
  `data-*` attributes; the shell keeps the `data-*` keys and drops the rest. The
  `ShellLinkData` and `ShellLinkSlot` types are exported from the root. A call
  with no new prop renders the 0.4.0 markup plus `data-shell-slot`.
- **Switcher row fields and `renderNetworkLabel`** (#770) - a
  `NetworkSwitcherItem` takes `description` (a line under the label), `status`
  (a chip after it), `mark` (short muted text such as `EN`, part of the link's
  name) and `hrefLang`, all display strings. Description and status are read
  through `aria-describedby`. `SiteHeader` and `SiteHeaderStatic` take
  `renderNetworkLabel(item)`, which draws a row's visible content (an app's
  lockup) as decoration, hidden from assistive tech, while a visually hidden
  `label` (then the mark) names the link. The current row still links
  `homeHref`. The `RenderNetworkLabel` type is exported from the root. A row
  with only `current`, `href` and `label` renders as before.
- **A theme cookie shares the theme across apps** (#770) - `themeCookie` on
  `SiteShell`, `SiteFrame` and `SiteThemeProvider` keeps the visitor's theme in
  a cookie that the app names, so apps on one site open in the same theme with
  no flash. The cookie is written when the visitor changes the theme, never on a
  plain visit, and `SiteShellStatic` takes `themeCookie` to read it only.
  Without the prop nothing changes. A `name` or `domain` a cookie cannot hold
  (whitespace, a control character, `;`, `,`, `=`; write an international
  domain in punycode) or a `maxAge` that is not an integer throws a
  `TypeError` when the shell or `SiteThemeProvider` renders; an empty `domain`
  counts as none.
- **Link options on the shell's nav, footer and button** (#770) -
  `SiteNavItem` and `SiteFooterLink` take `hrefLang` (set as `hreflang`) and
  `mark`, a short muted mark after the label such as `EN`. The mark sits inside
  the link, so its name reads `Label EN`. The header `cta` takes `external`,
  which means what it means on a nav link: a new tab with
  `rel="noopener noreferrer"`, a ↗ and the `labels.external` text, in the bar
  and in the menu of `SiteHeader` and `SiteHeaderStatic`. A call that uses none
  of them renders the same markup as before.
- **`ShellLinkEvents` reports clicks on shell links** (#770) - a `"use client"`
  part that renders nothing and adds one click listener on the document. A
  click on an `a[data-shell-slot]` anchor, or on a child of one, calls
  `onLinkClick({ event, link, slot })`. Anchors with any other slot value are
  ignored, a new handler does not add a second listener, and unmount removes
  the listener. It needs a hydrated app. The `ShellLinkEventsProps` and
  `ShellLinkClick` types are exported from the root.
- **The theme cookie script for a page with no React** (#770) -
  `themeCookieScript(settings)` and `themeCookieString(cookie, value, secure)`
  are exported from the root and from `@vllnt/ui/theme-cookie`, which imports
  no React, with the `ThemeCookieSeedSettings` type. The script is the one the
  shells run. Its new optional `attribute` (`"class"` or a `data-*` name) also
  puts the theme on `<html>` before the first paint, so a plain HTML page or
  another framework shares the theme with no flash. Both builders check the
  cookie the way the shells do.
- **`CommandDialog` full screen and placement** (#874) - `fullScreenBelow`
  (640, 768 or 1024) fills the viewport below that width: the list scrolls
  inside, the content clears the safe areas (with `viewport-fit=cover`) and the
  on-screen keyboard, and the close button is a 44 px target. Above it, and
  without the prop, it stays the centred card. `top="upper-third"` pins the
  card's top edge at 20% of the viewport so the search does not move as results
  filter. `closeButton` and `labels` pass to `DialogContent`, and
  `presentation` passes to `Dialog` untouched (`fullScreenBelow` and `top` apply
  to `"dialog"` only). The full screen is a `styles.css` media query keyed by
  `data-fullscreen-below`, so server and client markup match. Every placement
  keeps the title, focus in the search, the focus trap, the scroll lock, Escape
  and focus return. A call with none of the new props renders the same markup
  as before.
