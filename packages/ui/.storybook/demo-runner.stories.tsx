import type { Meta, StoryContext, StoryObj } from '@storybook/react-vite'
import { STORY_CHANGED } from 'storybook/internal/core-events'
import { addons } from 'storybook/preview-api'
import { expect, waitFor, within } from 'storybook/test'

import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '../src/components/atoms/sheet/sheet'
import { TagsInput } from '../src/components/atoms/tags-input/tags-input'
import { type Demo, runDemo, typeCharacter } from './demo'

/**
 * Checks of the demo runner (`demo.ts`), run by the Storybook Tests like any
 * story. The runner renders with reduced motion, so these call `runDemo`
 * with the mode set rather than reading it from the browser.
 *
 * `!dev` keeps them out of the sidebar and search of the published
 * Storybook, `!autodocs` out of the docs, and `visual-skip` out of the visual
 * diff: their play functions start on load.
 */
const meta = {
  tags: ['!dev', '!autodocs', 'visual-skip'],
  title: 'Demo Runner/Checks',
} satisfies Meta

export default meta
type Story = StoryObj<typeof meta>

function SheetExample() {
  return (
    <Sheet>
      <SheetTrigger asChild>
        <button className="rounded bg-primary px-4 py-2 text-primary-foreground" type="button">
          Open Sheet
        </button>
      </SheetTrigger>
      <SheetContent>
        <SheetHeader>
          <SheetTitle>Sheet Title</SheetTitle>
          <SheetDescription>Sheet description with contextual information.</SheetDescription>
        </SheetHeader>
      </SheetContent>
    </Sheet>
  )
}

/** Opens the sheet, then holds long enough to be paused mid-loop. */
const openSheet = async (demo: Demo, { canvas, canvasElement }: StoryContext): Promise<void> => {
  await demo.click(canvas.getByRole('button', { name: 'Open Sheet' }))
  await within(canvasElement.ownerDocument.body).findByRole('dialog', { name: 'Sheet Title' })
  await demo.wait(5000)
}

const overlay = (): HTMLElement | null => document.getElementById('sb-demo-overlay')

const cursorPosition = (): string => {
  const cursor = document.querySelector('[data-demo-cursor]')
  return cursor ? getComputedStyle(cursor).transform : 'none'
}

/**
 * Starts a check unpaused, as a new story does. The test-runner announces each
 * story (STORY_CHANGED); addon-vitest does not, so a check that an earlier one
 * left paused would never start its run.
 */
const startUnpaused = (context: StoryContext): void => {
  addons.getChannel().emit(STORY_CHANGED, context.id)
}

const settle = (milliseconds: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, milliseconds)
  })

/** Pause stops the loop where it is: the sheet stays open and the cursor stays put. */
export const PauseFreezesTheSheet: Story = {
  play: async (context) => {
    startUnpaused(context)
    const page = within(context.canvasElement.ownerDocument.body)
    const run = runDemo(openSheet, context, { animate: true, reducedMotion: false })
    const sheet = await page.findByRole('dialog', { name: 'Sheet Title' }, { timeout: 10_000 })
    await context.userEvent.click(page.getByRole('button', { name: 'Pause demo' }))
    await run
    await expect(page.getByRole('button', { name: 'Play demo' })).toBeVisible()
    const loop = overlay()?.dataset.demoLoop
    const cursor = cursorPosition()
    await settle(1500)
    await expect(cursorPosition()).toBe(cursor)
    await expect(overlay()?.dataset.demoLoop).toBe(loop)
    await expect(sheet).toBeVisible()
  },
  render: () => <SheetExample />,
}

/** Presses Pause from its own `pointerdown`: the demo stops mid-click. */
function PausesOnPress() {
  return (
    <button
      onPointerDown={() => {
        document.querySelector<HTMLButtonElement>('[data-demo-control]')?.click()
      }}
      type="button"
    >
      Step target
    </button>
  )
}

/**
 * A step still in flight when the demo pauses moves no focus, so it cannot
 * pull focus off the control a keyboard user just reached.
 */
export const PausedStepTakesNoFocus: Story = {
  play: async (context) => {
    startUnpaused(context)
    const page = within(context.canvasElement.ownerDocument.body)
    const target = context.canvas.getByRole('button', { name: 'Step target' })
    await expect(document.hasFocus()).toBe(true)
    await runDemo(
      async (demo) => {
        await demo.click(target)
      },
      context,
      { animate: true, reducedMotion: false },
    )
    await expect(page.getByRole('button', { name: 'Play demo' })).toBeVisible()
    await expect(target).not.toHaveFocus()
  },
  render: () => <PausesOnPress />,
}

/** Reduced motion: the end state at once, with no cursor, control or loop. */
export const ReducedMotionShowsTheEndState: Story = {
  play: async (context) => {
    const page = within(context.canvasElement.ownerDocument.body)
    await runDemo(openSheet, context, { animate: true, reducedMotion: true })
    const sheet = page.getByRole('dialog', { name: 'Sheet Title' })
    await expect(sheet).toBeVisible()
    await expect(overlay()?.hidden ?? true).toBe(true)
    await expect(page.queryByRole('button', { name: /demo$/ })).toBeNull()
    await settle(1500)
    await expect(sheet).toBeVisible()
  },
  render: () => <SheetExample />,
}

/**
 * `typeCharacter` without focus (a demo embedded on another origin) fires the
 * key events typing fires, so a comma adds a tag; with focus it types once.
 */
export const TypesWithoutFocus: Story = {
  play: async ({ canvas, userEvent }) => {
    const tags = canvas.getByRole('textbox', { name: 'Frameworks' })
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
    for (const character of 'Svelte,') {
      await typeCharacter(userEvent, tags, character)
    }
    await expect(tags).not.toHaveFocus()
    await expect(canvas.getByText('Svelte')).toBeVisible()
    await expect(tags).toHaveValue('')
    const notes = canvas.getByRole('textbox', { name: 'Notes' })
    notes.focus()
    for (const character of 'ab') {
      await typeCharacter(userEvent, notes, character)
    }
    await expect(notes).toHaveValue('ab')
  },
  render: () => (
    <div className="grid w-80 gap-4">
      <TagsInput aria-label="Frameworks" placeholder="Add a framework" />
      <label className="grid gap-1 text-sm">
        Notes
        <input className="rounded border px-2 py-1" type="text" />
      </label>
    </div>
  ),
}

/** A target far from where the cursor starts, so its move is a long one. */
function FarTarget() {
  return (
    <button className="fixed left-2 top-2" type="button">
      Far target
    </button>
  )
}

/**
 * A pause (or the frame leaving the screen, which stops the run the same way)
 * freezes the cursor at once, where it is, and not on the next rendering: an
 * off-screen frame on another origin may not render for seconds (#943).
 */
export const StopFreezesTheCursorAtOnce: Story = {
  play: async (context) => {
    startUnpaused(context)
    const page = within(context.canvasElement.ownerDocument.body)
    const target = context.canvas.getByRole('button', { name: 'Far target' })
    const run = runDemo(
      async (demo) => {
        await demo.click(target)
      },
      context,
      { animate: true, reducedMotion: false },
    )
    const cursor = document.querySelector<HTMLElement>('[data-demo-cursor]')
    if (!cursor) throw new Error('No demo cursor')
    await waitFor(
      () => {
        const [move] = cursor.getAnimations()
        expect(Number(move?.currentTime ?? 0)).toBeGreaterThan(120)
      },
      { interval: 10, timeout: 5000 },
    )
    page.getByRole('button', { name: 'Pause demo' }).click()
    const stoppedAt = cursorPosition()
    await run
    await settle(500)
    await expect(cursorPosition()).toBe(stoppedAt)
  },
  render: () => <FarTarget />,
}
