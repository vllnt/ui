import type { Args, StoryContext } from '@storybook/react-vite'

declare const vllntStoryGateEnabled: boolean

/** The Storybook Vitest config defines this flag independently of Vite's mode. */
export function isStoryGate(): boolean {
  return typeof vllntStoryGateEnabled !== 'undefined' && vllntStoryGateEnabled
}

/** With `storyGate.motion: 'both'`, mount once per preference in the gate. */
export function playWithMotionPreferences<TArgs extends Args>(
  play: (context: StoryContext<TArgs>) => Promise<void>,
): (context: StoryContext<TArgs>) => Promise<void> {
  // The ordinary preview must own rendering for embeds and global changes.
  if (!isStoryGate()) return play

  return async ({ mount, ...context }) => {
    const run = async () => play({ ...context, mount, canvas: await mount() })
    await run()

    const enableMotion = context.loaded.storyGateEnableMotion as (() => Promise<void>) | undefined
    if (enableMotion) {
      await enableMotion()
      await run()
    }
  }
}
