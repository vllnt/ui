import type { Meta, StoryContext, StoryObj } from '@storybook/react-vite'
import { expect, within } from 'storybook/test'

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '../src/components/molecules/alert-dialog/alert-dialog'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '../src/components/atoms/sheet/sheet'
import { TagsInput } from '../src/components/atoms/tags-input/tags-input'
import { type Demo, entered, runDemo, typeCharacter } from './demo'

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

const settle = (milliseconds: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, milliseconds)
  })

/** Pause stops the loop where it is: the sheet stays open and the cursor stays put. */
export const PauseFreezesTheSheet: Story = {
  play: async (context) => {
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

/**
 * `entered` waits for an overlay's enter animation. This panel's fade-in holds
 * it at `opacity: 0` for 600 ms (a stepped curve; `data-motion="essential"`
 * keeps the reduced-motion rule from shortening it), the case a busy runner
 * hits for one frame: the role query finds the panel while it still reads as
 * hidden, and only `entered` makes the visibility check safe.
 */
export const EnteredWaitsForTheEnterAnimation: Story = {
  play: async ({ canvas, canvasElement, userEvent }) => {
    const page = within(canvasElement.ownerDocument.body)
    await userEvent.click(canvas.getByRole('button', { name: 'Delete project' }))
    const dialog = await page.findByRole('alertdialog', { name: 'Delete this project?' })
    await expect(getComputedStyle(dialog).opacity).toBe('0')
    await expect(await entered(dialog)).toBeVisible()
  },
  render: () => (
    <AlertDialog>
      <AlertDialogTrigger className="rounded border px-4 py-2 text-sm">Delete project</AlertDialogTrigger>
      <AlertDialogContent
        data-motion="essential"
        style={{ animationDuration: '600ms', animationTimingFunction: 'steps(1, end)' }}
      >
        <AlertDialogTitle>Delete this project?</AlertDialogTitle>
        <AlertDialogCancel>Cancel</AlertDialogCancel>
      </AlertDialogContent>
    </AlertDialog>
  ),
}
