/// <reference types="@vitest/browser-playwright" />
// The reference adds the Playwright provider's `page` and `frame` to
// `BrowserCommandContext`; vitest.storybook.config.ts uses that provider.
import type { Page } from 'playwright'
import type { BrowserCommand } from 'vitest/node'

/**
 * Vitest browser commands for the story gate (`vitest-gate.ts`): the steps
 * that need the real Playwright page (pointer, keyboard and console), run on
 * the Node side against the frame the story renders in.
 */

interface ConsoleLog {
  errors: string[]
  warnings: string[]
}

/** Console output of each test page since the last `gateConsoleStart`. */
const consoleLogs = new WeakMap<Page, ConsoleLog>()

/**
 * Starts collecting the page's console errors and warnings for one story.
 * Playwright reports what the browser writes itself (a resource that fails to
 * load), not only `console.error` and `console.warn` calls.
 */
const gateConsoleStart: BrowserCommand<[]> = (context) => {
  const { page } = context
  const log = consoleLogs.get(page)
  if (log) {
    log.errors = []
    log.warnings = []
    return
  }
  const fresh: ConsoleLog = { errors: [], warnings: [] }
  consoleLogs.set(page, fresh)
  page.on('console', (message) => {
    if (message.type() === 'error') fresh.errors.push(message.text())
    if (message.type() === 'warning') fresh.warnings.push(message.text())
  })
}

/**
 * Returns the console output collected since `gateConsoleStart`. A round trip
 * to the story's frame first, so messages it logged before the call have
 * reached Node.
 */
const gateConsoleTake: BrowserCommand<[]> = async (context) => {
  const frame = await context.frame()
  await frame.evaluate(() => 0)
  const log = consoleLogs.get(context.page) ?? { errors: [], warnings: [] }
  return { errors: [...log.errors], warnings: [...log.warnings] }
}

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

type ReducedMotion = 'no-preference' | 'reduce'

/** Sets the browser's motion preference for both CSS and matchMedia. */
const gateSetReducedMotion: BrowserCommand<[ReducedMotion]> = async ({ page }, reducedMotion) => {
  await page.emulateMedia({ reducedMotion })
}

export const gateCommands = {
  gateConsoleStart,
  gateConsoleTake,
  gateHover,
  gatePointerAway,
  gatePress,
  gateSetReducedMotion,
}

declare module 'vitest/browser' {
  interface BrowserCommands {
    gateConsoleStart: () => Promise<void>
    gateConsoleTake: () => Promise<ConsoleLog>
    gateHover: (selector: string) => Promise<boolean>
    gatePointerAway: () => Promise<void>
    gatePress: (key: string) => Promise<void>
    gateSetReducedMotion: (preference: ReducedMotion) => Promise<void>
  }
}
