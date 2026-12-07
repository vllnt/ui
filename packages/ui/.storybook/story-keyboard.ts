/// <reference types="vite/client" />

import type { StoryContext } from '@storybook/react-vite'

import type {} from './vitest-gate-commands'

/** Drive native keyboard behavior in the gate, with a preview fallback. */
export async function pressStoryKey(
  userEvent: StoryContext['userEvent'],
  key: 'ArrowRight' | 'Enter' | 'Escape' | 'Space' | 'Tab',
): Promise<boolean> {
  if (import.meta.env.MODE === 'test') {
    const { commands } = await import('vitest/browser')
    await commands.gatePress(key)
    return true
  }

  // Native popovers only light-dismiss on a trusted Escape. The caller can
  // close them with their toggle in the published Storybook.
  if (key === 'Escape') return false
  if (key === 'Tab') await userEvent.tab()
  else await userEvent.keyboard(key === 'Space' ? ' ' : `{${key}}`)
  return false
}
