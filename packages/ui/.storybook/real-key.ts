/**
 * Real key presses for play functions. A script's synthetic key event has no
 * default action, so it cannot test native keyboard behaviour (arrow keys
 * scrolling a focused region). The story gate's setup file registers its
 * real-keyboard command here; the published Storybook has none.
 */

type Press = (key: string) => Promise<void>

let realPress: Press | undefined

/** Registers the real-keyboard command (vitest setup file only). */
export function setRealKeyPress(press: Press): void {
  realPress = press
}

/**
 * Presses `key` on the real keyboard in the story's frame. The focused
 * element keeps focus.
 *
 * @returns `false` where no real keyboard exists (the published Storybook).
 * @throws Under Vitest with no command registered, so a lost registration
 * fails the story instead of skipping its keyboard check.
 */
export async function pressRealKey(key: string): Promise<boolean> {
  if (!realPress) {
    // Vitest browser mode sets this global in the frame the tests run in.
    if ('__vitest_browser__' in globalThis) {
      throw new Error('pressRealKey: no real-keyboard command; vitest.setup.ts must call setRealKeyPress')
    }
    return false
  }
  await realPress(key)
  return true
}
