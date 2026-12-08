import { type ReactRenderer, type StoryContext, definePreview } from '@storybook/react-vite'

import addonDocs from '@storybook/addon-docs'
import addonPerformance from '@github-ui/storybook-addon-performance-panel'
import addonThemes, { withThemeByClassName } from '@storybook/addon-themes'

import '../styles.css'
import '../themes/default.css'
import './docs-overrides.css'

import { withUIAdapter } from './ui-adapter'

type StoryGateHooks = Record<'afterEach' | 'beforeEach', (context: StoryContext) => Promise<void>>
let storyGate: StoryGateHooks | undefined

/** The Vitest setup registers the gate without bundling it into Storybook. */
export function setStoryGateHooks(hooks: StoryGateHooks): void {
  storyGate = hooks
}

export default definePreview({
  addons: [addonDocs(), addonPerformance(), addonThemes()],

  afterEach: (context) => storyGate?.afterEach(context),
  beforeEach: (context) => storyGate?.beforeEach(context),

  decorators: [
    withUIAdapter,
    withThemeByClassName<ReactRenderer>({
      themes: {
        light: '',
        dark: 'dark',
      },
      defaultTheme: 'light',
    }),
  ],

  /**
   * Demo mode for stories tagged `demo` (see demo.ts): off by default, so their
   * play functions run as interaction tests. On with `globals=demo:true`.
   */
  globalTypes: {
    demo: {
      description: 'Animate demo stories for people',
      toolbar: {
        dynamicTitle: true,
        icon: 'play',
        items: [
          { title: 'Demo off', value: 'false' },
          { title: 'Demo on', value: 'true' },
        ],
      },
    },
  },
  initialGlobals: { demo: 'false' },

  parameters: {
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },
  },
})
