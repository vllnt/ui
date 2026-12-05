---
type: Added
---
- **A theme cookie shares the theme across apps** (#770) - `themeCookie` on
  `SiteShell`, `SiteFrame` and `SiteThemeProvider` keeps the visitor's theme in
  a cookie that the app names, so apps on one site open in the same theme with
  no flash. The cookie is written when the visitor changes the theme, never on a
  plain visit, and `SiteShellStatic` takes `themeCookie` to read it only.
  Without the prop nothing changes.
