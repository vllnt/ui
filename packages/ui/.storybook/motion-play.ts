import type { Args, StoryContext } from '@storybook/react-vite'

/** With `storyGate.motion: 'both'`, mount once per preference in the gate. */
export function playWithMotionPreferences<TArgs extends Args>(
  play: (context: StoryContext<TArgs>) => Promise<void>,
): (context: StoryContext<TArgs>) => Promise<void> {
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
