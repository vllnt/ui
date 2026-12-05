---
type: Added
---
- **Full-screen site switcher, with search and slots** (#873) - `SiteNetwork`
  takes `fullScreenBelow` (`640 | 768 | 1024`) with `labels.close`,
  `search` (`{ label, empty }`), `header` and `footer`. Below the width the
  open switcher is a full-screen modal sheet: a `dialog` with `aria-modal`,
  named by the network label, focus on Close and kept inside, the page scroll
  locked while it is the sheet and open, Esc and Close handing focus back to
  the title, and 44 px targets. `search` filters the rows by label ignoring
  case and accents, hides empty groups and reads the `empty` message in a
  polite live region; Esc in a filled field clears it first, and the next Esc
  closes (#921). `header` and `footer` render above and under the groups.
  All of it renders in the panel too. The sheet comes from media queries keyed
  by `data-fullscreen-below`, like `CommandDialog`, so server and client
  markup match. A network without these keys renders as before;
  `SiteHeaderStatic` ignores them. The open sheet leaves the header's layer
  as `CommandDialog` does (#921): it goes to the browser's top layer, or into
  a portal at the end of `body` where there is none, so a page layer above
  `z-40` no longer paints over it and a transformed, filtered or
  `backdrop-blur` ancestor no longer shrinks it. A network without these keys
  adds no focus listener to the page.
  `CommandDialog`'s content now carries `data-command-dialog`, and its
  full-screen rules key on it, so they never match the switcher.
