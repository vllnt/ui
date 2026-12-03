// THROWAWAY: proof that a Tailwind config change runs the visual jobs.
import type { Config } from 'tailwindcss'

import preset from './src/tailwind-preset'

/*
 * The library's own build (Storybook, Playwright CT) reads the source files;
 * consumers get the same theme from the published preset. Test files are left
 * out: they name classes as fixture data, and scanning them would add
 * utilities to the CSS that no component uses.
 */
const config = {
  content: [
    './src/**/*.{ts,tsx}',
    '!./src/**/*.test.{ts,tsx}',
    './playwright/**/*.{ts,tsx}',
  ],
  presets: [preset],
} satisfies Config

export default config
