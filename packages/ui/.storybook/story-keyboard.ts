import type { StoryContext } from '@storybook/react-vite'

import { isStoryGate } from './motion-play'
import type {} from './vitest-gate-commands'

/** Drive native keyboard behavior in the gate, with a preview fallback. */
export async function pressStoryKey(
  userEvent: StoryContext['userEvent'],
  key: 'ArrowRight' | 'Enter' | 'Escape' | 'Shift+Tab' | 'Space' | 'Tab',
): Promise<boolean> {
  if (isStoryGate()) {
    const { commands } = await import('vitest/browser')
    await commands.gatePress(key)
    return true
  }

  // Native popovers only light-dismiss on a trusted Escape. The caller can
  // close them with their toggle in the published Storybook.
  if (key === 'Escape') return false
  if (key === 'Tab') await userEvent.tab()
  else if (key === 'Shift+Tab') await userEvent.tab({ shift: true })
  else await userEvent.keyboard(key === 'Space' ? ' ' : `{${key}}`)
  return false
}
