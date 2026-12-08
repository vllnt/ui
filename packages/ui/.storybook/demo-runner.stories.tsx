import type { Meta, StoryContext, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import { STORY_CHANGED } from 'storybook/internal/core-events'
import { addons } from 'storybook/preview-api'
import { expect, waitFor, within } from 'storybook/test'

import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
} from '../src/components/atoms/context-menu/context-menu'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '../src/components/atoms/sheet/sheet'
import { Slider } from '../src/components/atoms/slider/slider'
import { TagsInput } from '../src/components/atoms/tags-input/tags-input'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '../src/components/molecules/alert-dialog/alert-dialog'
import { type Demo, entered, runDemo, stayOnPage, typeCharacter } from './demo'

/**
 * Checks of the demo runner (`demo.ts`), run by the Storybook Tests like any
 * story. The runner renders with reduced motion, so these call `runDemo`
 * with the mode set rather than reading it from the browser.
 *
 * `!dev` keeps them out of the sidebar and search of the published
 * Storybook, `!autodocs` out of the docs, `!manifest` out of the component
 * manifest that `@storybook/addon-mcp` serves to agents, and `visual-skip`
 * out of the visual diff: their play functions start on load.
 */
const meta = {
  tags: ['!dev', '!autodocs', '!manifest', 'visual-skip'],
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

/** A focusable SVG shape, as GeographyQuizMap's regions are. */
function SvgTarget() {
  return (
    <svg aria-label="Map" height="80" role="group" viewBox="0 0 120 80" width="120">
      <rect aria-label="Region" fill="currentColor" height="60" role="button" tabIndex={0} width="100" x="10" y="10" />
    </svg>
  )
}

/**
 * A step that clicks a focusable SVG shape moves focus itself, as with an
 * HTML element, so the demo keeps playing: `SVGElement` has its own `focus`.
 */
export const SvgFocusKeepsPlaying: Story = {
  play: async (context) => {
    startUnpaused(context)
    const page = within(context.canvasElement.ownerDocument.body)
    const region = context.canvas.getByRole('button', { name: 'Region' })
    let clicked = false
    await expect(document.hasFocus()).toBe(true)
    await runDemo(
      async (demo) => {
        await demo.click(region)
        clicked = true
        await expect(region).toHaveFocus()
        document.querySelector<HTMLButtonElement>('[data-demo-control]')?.click()
        await demo.wait()
      },
      context,
      { animate: true, reducedMotion: false },
    )
    await expect(clicked).toBe(true)
    await expect(page.getByRole('button', { name: 'Play demo' })).toBeVisible()
  },
  render: () => <SvgTarget />,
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

/** A slider, two page links kept in the frame, and a context menu. */
function HelperTargets() {
  const [page, setPage] = useState(1)
  return (
    <div className="grid w-80 gap-6">
      <Slider aria-label="Volume" defaultValue={[20]} max={100} step={1} />
      <nav
        aria-label="Pages"
        className="flex items-center gap-3 text-sm"
        onClickCapture={stayOnPage((url) => setPage(Number(url.searchParams.get('page'))))}
      >
        <a href="/blog?page=1">1</a>
        <a href="/blog?page=2">2</a>
        <span>Page {page}</span>
      </nav>
      <ContextMenu>
        <ContextMenuTrigger className="flex h-20 items-center justify-center rounded border border-dashed text-sm">
          Right-click here
        </ContextMenuTrigger>
        <ContextMenuContent>
          <ContextMenuItem>Reload</ContextMenuItem>
        </ContextMenuContent>
      </ContextMenu>
    </div>
  )
}

/**
 * Drags the slider from its value to 80% of the track, follows a page link
 * in place, then right-clicks the trigger. Ends with the menu open.
 */
const helperSteps = async (demo: Demo, { canvas, canvasElement }: StoryContext): Promise<void> => {
  const slider = canvas.getByRole('slider', { name: 'Volume' })
  const track = canvasElement.querySelector('[data-slot="slider-track"]')
  if (!track) throw new Error('No slider track')
  await demo.drag({ element: track, x: Number(slider.getAttribute('aria-valuenow')) / 100 }, { element: track, x: 0.8 })
  await expect(slider).toHaveAttribute('aria-valuenow', '80')
  const href = window.location.href
  await demo.click(canvas.getByRole('link', { name: '2' }))
  await expect(canvas.getByText('Page 2')).toBeVisible()
  await expect(window.location.href).toBe(href)
  await demo.rightClick(canvas.getByText('Right-click here'))
  const page = within(canvasElement.ownerDocument.body)
  const reload = await page.findByRole('menuitem', { name: 'Reload' })
  // The menu fades in: wait for the settled open state.
  await waitFor(() => expect(reload).toBeVisible())
}

/** Drag, a link kept in place and a right click, at full speed (the tests). */
export const HelpersAtFullSpeed: Story = {
  play: (context) => runDemo(helperSteps, context, { animate: false, reducedMotion: false }),
  render: () => <HelperTargets />,
}

/**
 * The same steps paced, with the cursor: they reach the same end state, and
 * the cursor follows the drag to its end. The script pauses the demo at the
 * end, so the check does not loop.
 */
export const HelpersPaced: Story = {
  play: async (context) => {
    startUnpaused(context)
    const { canvasElement } = context
    let dragEnd = ''
    await runDemo(
      async (demo, story) => {
        const track = canvasElement.querySelector('[data-slot="slider-track"]')
        if (!track) throw new Error('No slider track')
        const box = track.getBoundingClientRect()
        dragEnd = `${Math.round(box.left + box.width * 0.8)},${Math.round(box.top + box.height / 2)}`
        await demo.drag({ element: track, x: 0.2 }, { element: track, x: 0.8 })
        const cursor = new DOMMatrixReadOnly(cursorPosition())
        await expect(`${Math.round(cursor.m41)},${Math.round(cursor.m42)}`).toBe(dragEnd)
        await helperSteps(demo, story)
        document.querySelector<HTMLButtonElement>('[data-demo-control]')?.click()
        await demo.wait()
      },
      context,
      { animate: true, reducedMotion: false },
    )
    const page = within(canvasElement.ownerDocument.body)
    await expect(page.getByRole('button', { name: 'Play demo' })).toBeVisible()
    await expect(page.getByRole('menuitem', { name: 'Reload' })).toBeVisible()
  },
  render: () => <HelperTargets />,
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

/**
 * `entered` waits for an overlay's enter animation. This panel's fade-in holds
 * it at `opacity: 0` for 2.5 s (a stepped curve; `data-motion="essential"`
 * keeps the reduced-motion rule from shortening it), the case a busy runner
 * hits for one frame: the role query finds the panel while it still reads as
 * hidden, and only `entered` makes the visibility check safe. The hold is
 * long so that the `opacity: 0` precondition holds on a slow runner too.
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
        style={{ animationDuration: '2500ms', animationTimingFunction: 'steps(1, end)' }}
      >
        <AlertDialogTitle>Delete this project?</AlertDialogTitle>
        <AlertDialogCancel>Cancel</AlertDialogCancel>
      </AlertDialogContent>
    </AlertDialog>
  ),
}
