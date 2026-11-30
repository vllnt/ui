/**
 * The component folders of the site shell, as `src/components/shell-brand-guard.test.ts`
 * lists them. That guard fails on this repo's name in any file of these folders, so a
 * generated page of one of them links no type to the repo's source.
 * `scripts/shell-parts.test.mjs` keeps this list equal to the guard's.
 */
export const SHELL_PART_DIRS: readonly string[] = [
  'atoms/site-main',
  'atoms/skip-link',
  'molecules/site-footer',
  'molecules/site-frame',
  'molecules/theme-bar',
  'organisms/site-header',
  'organisms/site-header-static',
  'templates/site-shell',
  'templates/site-shell-static',
]
