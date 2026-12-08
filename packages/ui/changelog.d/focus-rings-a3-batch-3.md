---
type: Fixed
---
- **Keyboard focus shows a ring in eight further components** (#896) -
  `SocialFAB`, `StepByStep` (interactive mode), `StepNavigation`,
  `TableOfContents`, `TableOfContentsPanel`, the links in
  `TutorialIntroContent`, `ViewSwitcher` and `WorkspaceSwitcher` now draw the
  `--ring` focus ring (2 px plus offset) when you reach them with the keyboard.
  Before, they showed only the browser's default outline, or nothing.
- **`SocialFAB` opens its share platforms on keyboard focus** (#896) - focusing
  the Share action now opens the platform list, as hovering it does, so
  keyboard users can reach every platform. Before, the list opened only on
  mouse hover.
