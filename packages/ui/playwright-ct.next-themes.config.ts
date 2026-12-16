import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { defineConfig, devices } from '@playwright/experimental-ct-react'

const __dirname = dirname(fileURLToPath(import.meta.url))

/**
 * Component tests that need the real `next-themes`: its inline script, its
 * `localStorage` store and its provider. `playwright-ct.config.ts` swaps the
 * library for a stub that does none of that, so these tests run here, in files
 * named `*.next-themes.visual.tsx`, which the main config skips.
 *
 *   pnpm -F @vllnt/ui test:visual:next-themes
 */
export default defineConfig({
  testDir: './src/components',
  testMatch: '**/*.next-themes.visual.tsx',
  reporter: [['list']],

  use: {
    ctPort: 3101,
    // Its own build: the main config builds with the stub of next-themes
    ctCacheDir: 'playwright/.cache/next-themes',
    ctViteConfig: {
      resolve: {
        alias: {
          'next/link': resolve(__dirname, './.storybook/next-stubs.ts'),
          'next/navigation': resolve(__dirname, './.storybook/next-stubs.ts'),
        },
      },
      css: {
        postcss: resolve(__dirname, './postcss.config.mjs'),
      },
    },
  },

  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
})
