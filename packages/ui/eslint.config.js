import { react } from '@vllnt/eslint-config'
import { defineConfig, globalIgnores } from 'eslint/config'

import a12Allowlist from './eslint-rules/a12-allowlist.js'
import a12StatusTextColour from './eslint-rules/a12-status-text-colour.js'
import namedDisplayName from './eslint-rules/named-display-name.js'
import pureModuleCall from './eslint-rules/pure-module-call.js'

// One plugin object: flat config rejects two different objects under one name.
const vllnt = {
  rules: {
    'a12-no-status-text-colour': a12StatusTextColour,
    'named-display-name': namedDisplayName,
    'pure-module-call': pureModuleCall,
  },
}

/** The variants tests: the only files that import class-variance-authority and clsx. */
const variantOracleFiles = [
  'src/lib/__tests__/variant-props.ts',
  'src/lib/variants-definitions.test.ts',
  'src/lib/variants.test.ts',
]

const variantImportPaths = [
  {
    name: 'class-variance-authority',
    message: 'Import cva and VariantProps from lib/variants.',
  },
  {
    name: 'clsx',
    message: 'Use cn from lib/utils, or cx from lib/variants.',
  },
]

const NEXT_IMPORT_MESSAGE =
  'Components do not import Next.js: use AdapterLink, AdapterImage or the adapter hooks from lib/ui-adapter.'
const nextImportPath = { name: 'next', message: NEXT_IMPORT_MESSAGE }
const nextImportPattern = { group: ['next/*'], message: NEXT_IMPORT_MESSAGE }

/** Only the Next.js adapter may import `next/*`. */
const nextAdapterFiles = ['src/adapters/next.tsx']

const storyFiles = [
  '.storybook/**/*.{js,cjs,mjs,jsx,ts,cts,mts,tsx}',
  '**/*.stories.{ts,tsx}',
]
const storyParser = react.find(({ languageOptions }) => languageOptions?.parser)
  .languageOptions.parser

const uiRules = [
  ...react,
  {
    // `__tests__` holds shared test helpers; tsup and check:atomic key on that
    // exact name, so the folder keeps it.
    files: ['src/**/__tests__/**'],
    rules: { 'unicorn/filename-case': 'off', 'unicorn/no-null': 'off' },
  },
  {
    linterOptions: {
      reportUnusedDisableDirectives: 'error',
    },
  },
  {
    rules: {
      '@next/next/no-html-link-for-pages': 'off',
      'simple-import-sort/exports': 'off',
      'react/jsx-pascal-case': ['error', { allowAllCaps: true }],
      'jsx-a11y/anchor-ambiguous-text': 'error',
      'jsx-a11y/interactive-supports-focus': [
        'error',
        {
          tabbable: [
            'button',
            'checkbox',
            'link',
            'progressbar',
            'searchbox',
            'slider',
            'spinbutton',
            'switch',
            'textbox',
          ],
        },
      ],
      'jsx-a11y/lang': 'error',
      'jsx-a11y/no-aria-hidden-on-focusable': 'error',
      'jsx-a11y/no-interactive-element-to-noninteractive-role': 'error',
      'jsx-a11y/no-noninteractive-element-interactions': [
        'error',
        {
          // Passive focus tracking: an <article> observes focus bubbling from
          // its interactive children (e.g. ChronoEvent scroll-spy).
          article: ['onFocus'],
          body: ['onError', 'onLoad'],
          iframe: ['onError', 'onLoad'],
          img: ['onError', 'onLoad'],
        },
      ],
      'jsx-a11y/no-noninteractive-tabindex': 'error',
      'jsx-a11y/no-static-element-interactions': 'error',
      // cmdk styles its input wrapper via the `[cmdk-input-wrapper]` attribute selector.
      'react/no-unknown-property': ['error', { ignore: ['cmdk-input-wrapper'] }],
    },
  },
  {
    // cva, cx and VariantProps come from lib/variants, so the package ships
    // without class-variance-authority and clsx. They stay devDependencies as
    // the oracle of the variants tests, which are the only files to import them.
    // Components reach links, images and navigation through the framework
    // adapter (lib/ui-adapter, issue #737), never through `next/*`.
    files: ['src/**/*.{ts,tsx}'],
    ignores: [...variantOracleFiles, ...nextAdapterFiles],
    rules: {
      'no-restricted-imports': [
        'error',
        { paths: [...variantImportPaths, nextImportPath], patterns: [nextImportPattern] },
      ],
    },
  },
  {
    // The Next.js adapter keeps the variant restrictions.
    files: nextAdapterFiles,
    ignores: variantOracleFiles,
    rules: { 'no-restricted-imports': ['error', { paths: variantImportPaths }] },
  },
  {
    // A12 (signature v1.3): status colour goes on a glyph, a dot or a border,
    // never on words. See eslint-rules/a12-status-text-colour.js.
    files: ['src/components/**/*.tsx'],
    ignores: ['**/*.test.tsx', '**/*.visual.tsx'],
    plugins: { vllnt },
    rules: { 'vllnt/a12-no-status-text-colour': 'error' },
  },
  {
    // A component gets its displayName from `named`, as a pure annotated call,
    // so a bundler can drop it when nothing imports it. See
    // eslint-rules/named-display-name.js and lib/named.ts.
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['**/*.test.{ts,tsx}', 'src/**/__tests__/**', 'src/lib/ui-sdk.tsx', 'src/test-setup.ts'],
    plugins: { vllnt },
    rules: {
      'vllnt/named-display-name': 'error',
      // Module-level cva/createContext/memo/lazy calls are annotated pure, so a
      // narrow import drops the ones it does not use. See
      // eslint-rules/pure-module-call.js.
      'vllnt/pure-module-call': 'error',
    },
  },
  // Files that predate A12 (list only shrinks); flat config rejects an empty `files`.
  ...(a12Allowlist.length > 0
    ? [{ files: a12Allowlist, rules: { 'vllnt/a12-no-status-text-colour': 'off' } }]
    : []),
  {
    // The Drawer's `autoFocus` prop moves focus into the opened sheet (APG
    // modal dialog); the rule targets DOM autofocus on page load.
    files: ['**/drawer/drawer.tsx'],
    rules: {
      'jsx-a11y/no-autofocus': ['error', { ignoreNonDOM: true }],
    },
  },
  {
    // Scrolling regions and logs must be reachable by keyboard (WCAG 2.1.1,
    // axe scrollable-region-focusable). A labelled <section> is a region, and
    // no-redundant-roles forbids spelling role="region" on it.
    files: [
      '**/ai-artifact/ai-artifact.tsx',
      '**/bottom-activity-strip/bottom-activity-strip.tsx',
      '**/canvas-view/canvas-view.tsx',
      '**/code-block/code-block.tsx',
      '**/conversation-thread/conversation-thread.tsx',
      '**/gantt-chart/gantt-chart.tsx',
      '**/horizontal-scroll-row/horizontal-scroll-row.tsx',
      '**/parallel-timeline/parallel-timeline.tsx',
      '**/right-dock/right-dock.tsx',
    ],
    rules: {
      'jsx-a11y/no-noninteractive-tabindex': [
        'error',
        { roles: ['log', 'region'], tags: ['section'] },
      ],
    },
  },
  {
    // APG tabs: a tab panel without focusable content is itself a tab stop.
    files: ['**/tabs/tabs.tsx'],
    rules: {
      'jsx-a11y/no-noninteractive-tabindex': ['error', { roles: ['tabpanel'], tags: [] }],
    },
  },
  {
    // CanvasView's focusable workspace <section> pans and zooms with keys only
    // when it is the event target itself (RULES.md R12).
    files: ['**/canvas-view/canvas-view.tsx'],
    rules: {
      'jsx-a11y/no-noninteractive-element-interactions': [
        'error',
        {
          body: ['onError', 'onLoad'],
          iframe: ['onError', 'onLoad'],
          img: ['onError', 'onLoad'],
          section: ['onBlur', 'onKeyDown', 'onKeyUp'],
        },
      ],
    },
  },
  {
    // Tailwind theme keys (`DEFAULT`, `2xl`, `accordion-down`, `0%`) and the
    // Vite `@` path alias are dictated by the tools, not by our naming style.
    files: [
      'src/tailwind-animate.ts',
      'src/tailwind-preset.ts',
      'vitest.config.ts',
    ],
    rules: {
      '@typescript-eslint/naming-convention': 'off',
    },
  },
  {
    // `ISOWeek`, the class name keys like `button_next` and the component
    // names like `DayButton` are react-day-picker's names, kept so 0.3.0
    // call sites compile, so they cannot be camelCase.
    files: [
      'src/components/molecules/calendar/calendar-display.ts',
      'src/components/molecules/calendar/calendar-look.test.tsx',
      'src/components/molecules/calendar/calendar-look.ts',
    ],
    rules: {
      '@typescript-eslint/naming-convention': 'off',
    },
  },
  {
    // `onDayKeyPress` is react-day-picker's prop, and it hears React's
    // `keypress`, which React deprecated.
    files: ['src/components/molecules/calendar/calendar-day-events.ts'],
    rules: {
      '@typescript-eslint/no-deprecated': 'off',
    },
  },
  {
    files: ['**/cookie-consent/cookie-consent.tsx'],
    rules: {
      'max-lines-per-function': 'off',
    },
  },
  {
    // The deprecated JarvisDock aliases stay exported until 0.6.0
    // (vllnt/ui#682), so the barrel and the alias test have to name them.
    files: ['src/components/index.ts', '**/command-dock/command-dock.test.tsx'],
    rules: {
      '@typescript-eslint/no-deprecated': 'off',
    },
  },
  {
    files: ['**/*.test.{ts,tsx}', 'src/test-setup.ts'],
    rules: {
      'max-lines-per-function': 'off',
      'unicorn/no-null': 'off',
    },
  },
  {
    files: ['**/slideshow/slideshow.tsx'],
    rules: {
      'max-lines-per-function': 'off',
    },
  },
  {
    files: ['**/carousel/carousel.tsx'],
    rules: {
      'max-lines-per-function': 'off',
    },
  },
  {
    files: ['**/code-block/code-block.tsx'],
    rules: {
      'max-lines-per-function': 'off',
    },
  },
  {
    files: ['**/code-playground/code-playground.tsx'],
    rules: {
      'max-lines-per-function': 'off',
    },
  },
  {
    files: ['**/comparison/comparison.tsx'],
    rules: {
      'max-lines-per-function': 'off',
    },
  },
  {
    files: ['**/flow-diagram/flow-diagram.tsx'],
    rules: {
      'max-lines-per-function': 'off',
    },
  },
  {
    files: ['**/navbar-saas/navbar-saas.tsx'],
    rules: {
      'max-lines-per-function': 'off',
    },
  },
  {
    files: ['**/terminal/terminal.tsx'],
    rules: {
      'max-lines-per-function': 'off',
    },
  },
  {
    files: ['**/data-table/data-table.tsx'],
    rules: {
      'max-lines-per-function': 'off',
      'react-hooks/incompatible-library': 'off',
      'react/no-unstable-nested-components': 'off',
    },
  },
  {
    files: ['**/search-bar/search-bar.tsx'],
    rules: {
      'max-lines-per-function': 'off',
    },
  },
  {
    files: ['**/search-dialog/search-dialog.tsx'],
    rules: {
      'max-lines-per-function': 'off',
    },
  },
  {
    files: ['**/tldr-section/tldr-section.tsx'],
    rules: {
      'max-lines-per-function': 'off',
    },
  },
  {
    files: ['**/progress-card/progress-card.tsx'],
    rules: {
      'max-lines-per-function': 'off',
    },
  },
  {
    files: ['**/theme-toggle/theme-toggle.tsx'],
    rules: {
      'max-lines-per-function': 'off',
    },
  },
  {
    files: ['**/use-*.ts'],
    rules: {
      'max-lines-per-function': 'off',
    },
  },
  {
    // Generated from a component definition: scripts/generate-definitions.ts owns the
    // layout (one table row per line, not prettier's wrapping), and the contract-value
    // table is an array of elements rendered one at a time, never a list, so no key.
    // src/components/component-definitions.test.ts pins the bytes. Every other rule applies.
    files: ['src/**/*.generated.test.tsx'],
    rules: {
      'prettier/prettier': 'off',
      'react/jsx-key': 'off',
    },
  },
]

export default defineConfig(
  // Build-tool configs outside the typed component surface are not linted.
  globalIgnores([
    'node_modules/**',
    'dist/**',
    'storybook-static/**',
    'storybook-base/**',
    '.visual-diff/**',
    '.client-js/**',
    'eslint.config.js',
    'eslint-rules/**',
    'scripts/**',
    'test/fixtures/**',
    'playwright-ct.config.ts',
    'playwright-ct.next-themes.config.ts',
    'playwright/**',
    'postcss.config.mjs',
    'tailwind.config.ts',
    'tsup.config.ts',
    'tsup.preset-cjs.config.ts',
    'src/**/*.visual.tsx',
  ]),
  { files: ['**/*'], ignores: storyFiles, extends: uiRules },
  {
    // Stories only need a syntax check here, so reuse the parser without type checking.
    files: storyFiles,
    languageOptions: { parser: storyParser },
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector:
            'MemberExpression[object.type="MemberExpression"][object.object.type="MetaProperty"][object.object.meta.name="import"]' +
            ':matches([object.property.name="env"], [object.property.value="env"])' +
            ':matches([property.name="MODE"], [property.value="MODE"])',
          message:
            'Use isStoryGate() from .storybook/motion-play to check whether the Storybook Vitest gate is running.',
        },
      ],
    },
  },
)
