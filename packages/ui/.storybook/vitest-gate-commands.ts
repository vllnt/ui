import type { BrowserCommand } from 'vitest/node'

/**
 * Vitest browser commands for the story gate (`vitest-gate.ts`): the steps
 * that need the real Playwright page (pointer and keyboard), run on the Node
 * side against the frame the story renders in.
 */

/** Hovers the element `selector` matches; resolves false when it cannot. */
const gateHover: BrowserCommand<[selector: string]> = async (context, selector) => {
  const frame = await context.frame()
  return frame
    .locator(selector)
    .hover({ force: true, timeout: 1000 })
    .then(
      () => true,
      () => false,
    )
}

/**
 * Presses one key (`Tab`, `Escape`, `Enter`) on the real keyboard, in the
 * story's frame: the key goes to the focused frame, so it takes focus first
 * (its focused element stays).
 */
const gatePress: BrowserCommand<[key: string]> = async (context, key) => {
  const frame = await context.frame()
  await frame.evaluate(() => {
    window.focus()
  })
  await context.page.keyboard.press(key)
}

/**
 * Moves the pointer off the page, so nothing in the story stays hovered (the
 * story has no padding here, so the frame's corner can be on it).
 */
const gatePointerAway: BrowserCommand<[]> = async (context) => {
  await context.page.mouse.move(-1000, -1000)
}

export const gateCommands = { gateHover, gatePointerAway, gatePress }

declare module 'vitest/browser' {
  interface BrowserCommands {
    gateHover: (selector: string) => Promise<boolean>
    gatePointerAway: () => Promise<void>
    gatePress: (key: string) => Promise<void>
  }
}
