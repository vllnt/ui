import type { Config } from 'tailwindcss'

import preset from './src/tailwind-preset'

/*
 * The library's own build (Storybook, Playwright CT, tests) reads the source
 * files; consumers get the same theme from the published preset.
 */
const config = {
  content: ['./src/**/*.{ts,tsx}', './playwright/**/*.{ts,tsx}'],
  presets: [preset],
} satisfies Config

export default config
