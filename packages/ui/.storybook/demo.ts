import type { StoryContext } from '@storybook/react-vite'
import { bindPersistentLayer } from '@ui-sdk/core'
import { FORCE_REMOUNT, STORY_CHANGED } from 'storybook/internal/core-events'
import { addons } from 'storybook/preview-api'

/**
 * Demo stories: one play function, two speeds.
 *
 * A story tagged `demo` wraps its play function in {@link demoPlay} and acts
 * through the {@link Demo} helpers. By default (the test-runner, addon-vitest,
 * a normal Storybook visit) the helpers call `userEvent` at full speed, so the
 * play function is an interaction test. With the `demo` global on
 * (`iframe.html?id=<story>&globals=demo:true`, or the toolbar toggle) the
 * same steps run for people: a cursor glides to each target and shows a click
 * ripple, steps wait a readable pause, and the story remounts and plays again
 * after a hold.
 *
 * Accessibility: under `prefers-reduced-motion: reduce` the demo plays once at
 * full speed and stays on its end state, with no cursor and no loop. A
 * "Pause demo" button, first in the tab order, stops the loop (WCAG 2.2.2);
 * any real key press or pointer press elsewhere in the frame also pauses it,
 * so a modal the demo opened cannot trap a keyboard user in a moving demo.
 * "Play demo" restarts it from the first step. Focus the demo did not move
 * there itself pauses too: Tab from the host page into the frame (Firefox
 * stops on the <iframe> first, the next Tab lands on the button) never
 * reaches this frame's keydown. A new story
 * starts unpaused. The cursor is `aria-hidden` and nothing in the overlay but
 * the button takes pointer events. The overlay is a ui-sdk persistent layer
 * (as toasts are), so a menu or dialog the demo opens leaves the button
 * clickable and focusable instead of making it inert.
 *
 * Embedded in another page: the loop runs only while the frame is on screen
 * (an IntersectionObserver on the root element sees the top-level viewport,
 * also across origins) and the page is visible. Hidden, the run stops; shown
 * again, the story remounts and starts over. That is not a pause: the button
 * keeps saying "Pause demo". While a demo plays, `focus()` in the frame never
 * takes focus from the host page (it does nothing until the frame has focus)
 * and never scrolls, and steps never scroll, so typing and scrolling in the
 * host page are left alone. A `demo.type` into a field it could not focus
 * fires `keydown`, `input` and `keyup` as typing would.
 *
 * Each demo story declares its approximate loop length for the docs site,
 * `parameters: { demo: { durationMs } }`; demo mode warns in the console when
 * a loop runs more than 35% away from it.
 */

/** The actions a demo step can take. */
export interface Demo {
  /** Clicks `target`. */
  click(target: Element): Promise<void>
  /** Moves the pointer over `target`. */
  hover(target: Element): Promise<void>
  /** Clicks `target`, then types `text` into it. */
  type(target: Element, text: string): Promise<void>
  /** Holds a readable pause in demo mode; does nothing at full speed. */
  wait(milliseconds?: number): Promise<void>
}

type UserEvent = StoryContext['userEvent']

/** Readable pause after each step. */
const STEP_PAUSE = 650
/** Pause before the first step, so the start state is seen. */
const START_PAUSE = 700
/** Hold on the end state before the loop restarts. */
const END_HOLD = 1800
/** Delay between typed characters. */
const TYPE_DELAY = 90
/** How far the measured loop may drift from `durationMs` before a warning. */
const DURATION_TOLERANCE = 0.35
const EASING = 'cubic-bezier(0.65, 0, 0.35, 1)'

const ROOT_ID = 'sb-demo-overlay'

const STYLES = `
#${ROOT_ID} {
  position: fixed; inset: 0; width: auto; height: auto; margin: 0; padding: 0;
  border: 0; background: transparent; overflow: visible; pointer-events: none;
}
#${ROOT_ID} [data-demo-cursor] {
  position: fixed; left: 0; top: 0; z-index: 2147483647;
  width: 22px; height: 22px; margin: -2px 0 0 -3px;
}
#${ROOT_ID} [data-demo-ripple] {
  position: fixed; z-index: 2147483646; width: 36px; height: 36px;
  margin: -18px 0 0 -18px; border-radius: 9999px;
  border: 2px solid oklch(var(--foreground));
}
#${ROOT_ID} [data-demo-control] {
  position: fixed; right: 12px; bottom: 12px; z-index: 2147483647;
  pointer-events: auto; min-height: 28px; padding: 4px 10px;
  font: 500 12px/1.2 var(--font-sans, ui-monospace, monospace);
  color: oklch(var(--foreground)); background: oklch(var(--background));
  border: 1px solid oklch(var(--foreground) / 0.4);
  border-radius: var(--radius-control, 4px); cursor: pointer;
}
#${ROOT_ID} [data-demo-control]:focus-visible {
  outline: 2px solid oklch(var(--ring)); outline-offset: 2px;
}
`

const CURSOR_SVG = `<svg viewBox="0 0 22 22" width="22" height="22" aria-hidden="true" focusable="false"><path d="M3 2 L3 18 L7.5 14 L10.5 20.5 L13.5 19 L10.5 12.5 L16.5 12.5 Z" fill="oklch(var(--foreground))" stroke="oklch(var(--background))" stroke-width="1.5" stroke-linejoin="round"/></svg>`

interface Overlay {
  readonly control: HTMLButtonElement
  readonly cursor: HTMLElement
  readonly root: HTMLElement
}

/** Lives as long as the preview frame, across story remounts. */
const state: {
  current: AbortController | undefined
  loops: number
  overlay: Overlay | undefined
  paused: boolean
  restart: (() => void) | undefined
  /** The run whose user-event action is in flight, if any. */
  step: AbortSignal | undefined
  /** On screen and the page visible. */
  visible: boolean
  /** A run stopped because the frame was hidden: start over once shown. */
  waitingForView: boolean
  x: number
  y: number
} = {
  current: undefined,
  loops: 0,
  overlay: undefined,
  paused: false,
  restart: undefined,
  step: undefined,
  visible: true,
  waitingForView: false,
  x: Number.NaN,
  y: Number.NaN,
}

const nativeFocus = HTMLElement.prototype.focus
const nativeSelect = {
  input: HTMLInputElement.prototype.select,
  textarea: HTMLTextAreaElement.prototype.select,
}
/** True while a `focus()` call in the frame (a step, or a component) runs. */
let scriptedFocus = false

/**
 * `focus()` while a demo plays: does nothing unless the frame already has
 * focus, so a step never takes it from the host page, and never scrolls. A
 * step still in flight when its run stopped (a pause) moves no focus either,
 * so it cannot pull focus off the control a keyboard user just reached.
 */
function demoFocus(this: HTMLElement, options?: FocusOptions): void {
  if (!document.hasFocus() || state.step?.aborted) return
  scriptedFocus = true
  try {
    nativeFocus.call(this, { ...options, preventScroll: true })
  } finally {
    scriptedFocus = false
  }
}

/**
 * `select()` while a demo plays. Chromium focuses a field it selects, without
 * calling `focus()`, so without focus (or in a stopped step) it does nothing:
 * a selection only shows in a focused field anyway.
 */
function demoSelect(this: HTMLInputElement | HTMLTextAreaElement): void {
  if (!document.hasFocus() || state.step?.aborted) return
  scriptedFocus = true
  try {
    if (this instanceof HTMLInputElement) nativeSelect.input.call(this)
    else nativeSelect.textarea.call(this)
  } finally {
    scriptedFocus = false
  }
}

/** The `focus` property the page had before {@link guardFocus} replaced it. */
let pageFocus: PropertyDescriptor | undefined

/**
 * Turns the focus and select guards on or off. On, it replaces the whole
 * `focus` property, not just its value: Storybook's preview defines it as an
 * accessor that hands back the unpatched `focus` when an element reads it
 * twice in one tick (user-event's press, then a component's own focus call),
 * which would get past an assigned guard. Off, it puts back what was there.
 */
const guardFocus = (on: boolean): void => {
  if (on && !pageFocus) {
    pageFocus = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'focus')
    Object.defineProperty(HTMLElement.prototype, 'focus', {
      configurable: true,
      value: demoFocus,
      writable: true,
    })
    HTMLInputElement.prototype.select = demoSelect
    HTMLTextAreaElement.prototype.select = demoSelect
  } else if (!on && pageFocus) {
    Object.defineProperty(HTMLElement.prototype, 'focus', pageFocus)
    pageFocus = undefined
    HTMLInputElement.prototype.select = nativeSelect.input
    HTMLTextAreaElement.prototype.select = nativeSelect.textarea
  }
}

const isDemoMode = (globals: StoryContext['globals']): boolean =>
  globals.demo === true || globals.demo === 'true'

const prefersReducedMotion = (): boolean =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches

const declaredDuration = (parameters: StoryContext['parameters']): number | undefined => {
  const demo: unknown = parameters.demo
  if (typeof demo !== 'object' || demo === null || !('durationMs' in demo)) return undefined
  return typeof demo.durationMs === 'number' ? demo.durationMs : undefined
}

/** The error a paused or left demo stops its steps with; never shown. */
const stopped = (): Error => new Error('Demo stopped')

/** Resolves after `milliseconds`, or rejects once the run is aborted. */
const sleep = (milliseconds: number, signal: AbortSignal): Promise<void> =>
  new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(stopped())
      return
    }
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', stop)
      resolve()
    }, milliseconds)
    const stop = (): void => {
      clearTimeout(timer)
      reject(stopped())
    }
    signal.addEventListener('abort', stop, { once: true })
  })

/** Waits for `animation`; on abort freezes it where it is and stops. */
const finish = (animation: Animation, signal: AbortSignal): Promise<void> =>
  new Promise((resolve, reject) => {
    const stop = (): void => {
      animation.pause()
      reject(stopped())
    }
    if (signal.aborted) {
      stop()
      return
    }
    signal.addEventListener('abort', stop, { once: true })
    animation.finished.then(
      () => {
        signal.removeEventListener('abort', stop)
        resolve()
      },
      () => undefined,
    )
  })

const setControl = (control: HTMLButtonElement, paused: boolean): void => {
  control.textContent = paused ? 'Play demo' : 'Pause demo'
}

const pause = (): void => {
  if (state.paused) return
  state.paused = true
  state.current?.abort()
  if (state.overlay) setControl(state.overlay.control, true)
}

const resume = (): void => {
  if (!state.paused) return
  state.paused = false
  if (state.overlay) setControl(state.overlay.control, false)
  state.restart?.()
}

const setVisible = (visible: boolean): void => {
  if (visible === state.visible) return
  state.visible = visible
  if (!visible) {
    if (state.current && !state.current.signal.aborted) {
      state.waitingForView = true
      state.current.abort()
    }
    return
  }
  if (state.waitingForView && !state.paused) {
    state.waitingForView = false
    state.restart?.()
  }
}

const watchVisibility = (): void => {
  const view = { hidden: document.visibilityState === 'hidden', offscreen: false }
  const update = (): void => setVisible(!view.hidden && !view.offscreen)
  document.addEventListener('visibilitychange', () => {
    view.hidden = document.visibilityState === 'hidden'
    update()
  })
  new IntersectionObserver((entries) => {
    const entry = entries.at(-1)
    if (!entry) return
    view.offscreen = !entry.isIntersecting
    update()
  }).observe(document.documentElement)
}

/**
 * Focus that no `focus()` call moved (Tab, a click) pauses the demo. A pointer
 * press on the control focuses it without `:focus-visible`: its click toggles.
 */
const pauseOnUserFocus = (event: FocusEvent): void => {
  if (scriptedFocus || !state.overlay || state.overlay.root.hidden) return
  const { control } = state.overlay
  if (event.target === control && !control.matches(':focus-visible')) return
  pause()
}

/** A real (trusted) key or pointer press outside the control pauses the demo. */
const pauseOnUserInput = (event: Event): void => {
  if (!event.isTrusted || !state.overlay || state.overlay.root.hidden) return
  if (event.target instanceof Node && state.overlay.control.contains(event.target)) return
  pause()
}

const createOverlay = (): Overlay => {
  const style = document.createElement('style')
  style.textContent = STYLES
  const root = document.createElement('div')
  root.id = ROOT_ID
  const control = document.createElement('button')
  control.type = 'button'
  control.dataset.demoControl = ''
  control.addEventListener('click', () => {
    if (state.paused) resume()
    else pause()
  })
  const cursor = document.createElement('div')
  cursor.dataset.demoCursor = ''
  cursor.setAttribute('aria-hidden', 'true')
  cursor.innerHTML = CURSOR_SVG
  root.popover = 'manual'
  root.append(style, control, cursor)
  document.body.prepend(root)
  root.showPopover()
  bindPersistentLayer(root)
  document.addEventListener('pointerdown', pauseOnUserInput, true)
  document.addEventListener('keydown', pauseOnUserInput, true)
  document.addEventListener('focusin', pauseOnUserFocus, true)
  watchVisibility()
  addons.getChannel().on(STORY_CHANGED, () => {
    state.current?.abort()
    state.paused = false
    state.waitingForView = false
    hideOverlay()
  })
  return { control, cursor, root }
}

const showOverlay = (): Overlay => {
  state.overlay ??= createOverlay()
  const { control, cursor, root } = state.overlay
  root.hidden = false
  guardFocus(true)
  setControl(control, state.paused)
  if (Number.isNaN(state.x)) {
    state.x = window.innerWidth / 2
    state.y = window.innerHeight - 40
  } else {
    // A pause froze the cursor mid-move: carry on from where it stopped.
    const transform = getComputedStyle(cursor).transform
    if (transform !== 'none') {
      const { m41, m42 } = new DOMMatrixReadOnly(transform)
      state.x = m41
      state.y = m42
    }
  }
  for (const animation of cursor.getAnimations()) animation.cancel()
  cursor.style.transform = `translate(${state.x}px, ${state.y}px)`
  return state.overlay
}

function hideOverlay(): void {
  guardFocus(false)
  if (state.overlay) state.overlay.root.hidden = true
}

/**
 * Moves the pointer onto the middle of `target`. `userEvent.hover` reports
 * the pointer at (0, 0), which a menu tracking the pointer position ignores.
 */
const pointTo = (userEvent: UserEvent, target: Element): Promise<void> => {
  const box = target.getBoundingClientRect()
  return userEvent.pointer({
    coords: { clientX: box.left + box.width / 2, clientY: box.top + box.height / 2 },
    target,
  })
}

const fullSpeed = (userEvent: UserEvent): Demo => ({
  click: (target) => userEvent.click(target),
  hover: (target) => pointTo(userEvent, target),
  type: (target, text) => userEvent.type(target, text),
  wait: () => Promise.resolve(),
})

const PUNCTUATION_CODES: Readonly<Record<string, string>> = {
  ' ': 'Space',
  ',': 'Comma',
  '-': 'Minus',
  '.': 'Period',
  '/': 'Slash',
}

/** The physical key that types `character` on a US layout (`KeyboardEvent.code`). */
const keyCode = (character: string): string => {
  if (/^[a-z]$/i.test(character)) return `Key${character.toUpperCase()}`
  if (/^\d$/.test(character)) return `Digit${character}`
  return PUNCTUATION_CODES[character] ?? ''
}

/**
 * Types one character into `target`. With focus it is a user-event key press.
 * Without focus (the frame does not have it, see {@link demoFocus}) it fires
 * what typing fires: `keydown`, then, unless that was cancelled, the new value
 * and `input`, then `keyup`. A React field still updates, and a key handler
 * still runs (a comma that adds a tag).
 *
 * @param userEvent - The story's user-event instance.
 * @param target - The field to type into.
 * @param character - One character.
 * @returns Once the character is typed.
 */
export const typeCharacter = async (
  userEvent: UserEvent,
  target: Element,
  character: string,
): Promise<void> => {
  if (target.ownerDocument.activeElement === target) {
    await userEvent.keyboard(character)
    return
  }
  const key = {
    bubbles: true,
    cancelable: true,
    code: keyCode(character),
    composed: true,
    key: character,
  }
  const inserts = target.dispatchEvent(new KeyboardEvent('keydown', key))
  if (inserts && (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement)) {
    const setValue = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(target), 'value')?.set
    setValue?.call(target, `${target.value}${character}`)
    target.dispatchEvent(
      new InputEvent('input', { bubbles: true, data: character, inputType: 'insertText' }),
    )
  }
  target.dispatchEvent(new KeyboardEvent('keyup', key))
}

const paced = (userEvent: UserEvent, overlay: Overlay, signal: AbortSignal): Demo => {
  /** Runs one user-event action, marked as this run's step for {@link demoFocus}. */
  const act = async (action: () => Promise<void>): Promise<void> => {
    state.step = signal
    try {
      await action()
    } finally {
      if (state.step === signal) state.step = undefined
    }
  }

  const moveTo = async (target: Element): Promise<void> => {
    const box = target.getBoundingClientRect()
    const x = box.left + box.width / 2
    const y = box.top + box.height / 2
    const distance = Math.hypot(x - state.x, y - state.y)
    const animation = overlay.cursor.animate(
      [
        { transform: `translate(${state.x}px, ${state.y}px)` },
        { transform: `translate(${x}px, ${y}px)` },
      ],
      { duration: Math.min(900, Math.max(350, distance * 1.4)), easing: EASING, fill: 'forwards' },
    )
    await finish(animation, signal)
    state.x = x
    state.y = y
  }

  const ripple = (): void => {
    const dot = document.createElement('div')
    dot.dataset.demoRipple = ''
    dot.setAttribute('aria-hidden', 'true')
    dot.style.left = `${state.x}px`
    dot.style.top = `${state.y}px`
    overlay.root.append(dot)
    dot
      .animate(
        [
          { opacity: 0.9, transform: 'scale(0.3)' },
          { opacity: 0, transform: 'scale(1.5)' },
        ],
        { duration: 450, easing: 'ease-out', fill: 'forwards' },
      )
      .finished.then(
        () => dot.remove(),
        () => dot.remove(),
      )
  }

  const click = async (target: Element): Promise<void> => {
    await moveTo(target)
    ripple()
    await act(() => userEvent.click(target))
    await sleep(STEP_PAUSE, signal)
  }

  return {
    click,
    async hover(target) {
      await moveTo(target)
      await act(() => pointTo(userEvent, target))
      await sleep(STEP_PAUSE, signal)
    },
    async type(target, text) {
      await moveTo(target)
      ripple()
      await act(() => userEvent.click(target))
      for (const character of text) {
        await sleep(TYPE_DELAY, signal)
        await act(() => typeCharacter(userEvent, target, character))
      }
      await sleep(STEP_PAUSE, signal)
    },
    wait: (milliseconds = STEP_PAUSE) => sleep(milliseconds, signal),
  }
}

/** How {@link runDemo} plays a script. */
export interface DemoMode {
  /** Pace, draw the cursor and loop (the `demo` global). */
  readonly animate: boolean
  /** Show the end state at full speed instead (`prefers-reduced-motion`). */
  readonly reducedMotion: boolean
}

/**
 * Plays a demo script in the given mode. {@link demoPlay} reads the mode from
 * the story and the browser; the runner's own stories pass it directly.
 *
 * @param script - The steps, acting only through the {@link Demo} helpers.
 * @param context - The story context.
 * @param mode - Whether to animate, and whether motion is reduced.
 * @returns Once the steps ran, or once a pause, a hidden frame or a story
 *   change stopped them.
 */
export async function runDemo<TContext extends StoryContext>(
  script: (demo: Demo, context: TContext) => Promise<void>,
  context: TContext,
  mode: DemoMode,
): Promise<void> {
  if (!mode.animate || mode.reducedMotion) {
    hideOverlay()
    await script(fullSpeed(context.userEvent), context)
    return
  }
  const overlay = showOverlay()
  const channel = addons.getChannel()
  const restart = (): void => {
    setTimeout(() => channel.emit(FORCE_REMOUNT, { storyId: context.id }), 0)
  }
  state.restart = restart
  if (state.paused) return
  if (!state.visible) {
    state.waitingForView = true
    return
  }
  const run = new AbortController()
  state.current?.abort()
  state.current = run
  context.abortSignal.addEventListener('abort', () => run.abort(), { once: true })
  state.loops += 1
  overlay.root.dataset.demoLoop = String(state.loops)
  const started = performance.now()
  try {
    await sleep(START_PAUSE, run.signal)
    await script(paced(context.userEvent, overlay, run.signal), context)
    await sleep(END_HOLD, run.signal)
  } catch (error) {
    if (run.signal.aborted) return
    throw error
  }
  const declared = declaredDuration(context.parameters)
  const measured = performance.now() - started
  if (declared && Math.abs(measured - declared) / declared > DURATION_TOLERANCE) {
    console.warn(
      `${context.id}: one demo loop took ${Math.round(measured)} ms; parameters.demo.durationMs says ${declared}.`,
    )
  }
  restart()
}

/**
 * Wraps a demo story's play function. See the file comment for the modes.
 *
 * @param script - The steps, acting only through the {@link Demo} helpers.
 * @returns The story's `play` function.
 * @example
 * play: demoPlay(async (demo, { canvas }) => {
 *   await demo.click(canvas.getByRole('button', { name: 'Open' }))
 *   await expect(await entered(canvas.getByRole('dialog'))).toBeVisible()
 * })
 */
export function demoPlay<TContext extends StoryContext>(
  script: (demo: Demo, context: TContext) => Promise<void>,
): (context: TContext) => Promise<void> {
  return (context) =>
    runDemo(script, context, {
      animate: isDemoMode(context.globals),
      reducedMotion: prefersReducedMotion(),
    })
}

/**
 * Waits until `element` has finished entering, then returns it: ui-sdk has
 * cleared its `data-starting-style` mark (set as a popup opens, removed a
 * frame later) and every finite animation the element runs itself (an
 * overlay's fade, zoom or slide in) has finished. Assert an overlay's
 * visibility only after it.
 *
 * A role query finds an overlay as soon as it is in the page, while its enter
 * animation may still hold it at `opacity: 0`. Stories render with
 * `prefers-reduced-motion: reduce`, which shortens that animation to 0.01 ms,
 * but the animation still starts on the next frame: until then the element
 * reads as hidden, and on a busy runner that frame can come after the
 * assertion. Animations of the element's content (a spinner, a 20 s progress
 * bar) are not waited for, and neither are endless or paused ones.
 *
 * @param element - The overlay, as a query found it.
 * @returns The same element, once its own animations have finished.
 * @example
 * const dialog = await entered(await page.findByRole('dialog'))
 * await expect(dialog).toBeVisible()
 */
export async function entered<TElement extends Element>(element: TElement): Promise<TElement> {
  while (element.hasAttribute('data-starting-style')) {
    await new Promise<void>((resolve) => {
      new MutationObserver((_records, observer) => {
        observer.disconnect()
        resolve()
      }).observe(element, { attributeFilter: ['data-starting-style'], attributes: true })
    })
  }
  for (;;) {
    const entering = element
      .getAnimations()
      .filter(
        (animation) =>
          animation.playState === 'running' &&
          animation.effect?.getTiming().iterations !== Infinity,
      )
    if (entering.length === 0) return element
    await Promise.all(entering.map((animation) => animation.finished.catch(() => undefined)))
  }
}
