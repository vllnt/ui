import type { StoryContext } from '@storybook/react-vite'
import axe from 'axe-core'
import { onTestFinished } from 'vitest'
import { commands } from 'vitest/browser'

import {
  blend,
  contrast,
  type Rgba,
  shippedStacks,
  type Stack,
  worstOver,
} from '../src/lib/__tests__/contrast'
import type {} from './vitest-gate-commands'

/**
 * Story gate for the `storybook` Vitest project (`vitest.storybook.config.ts`),
 * run as preview `beforeEach` / `afterEach` hooks registered by `vitest.setup.ts`. CI
 * runs it in the "Storybook Tests (Vitest n/3)" jobs of `storybook.yml`.
 *
 * Every story fails on console errors, React warnings and axe-core
 * violations (WCAG 2.0/2.1/2.2 A + AA), checked in the light and dark theme,
 * each with the glass (`html[data-glass="on"]`) and the solid material
 * (`html[data-glass="off"]`); a finding names its pass, `[dark glass]`. The
 * other checks run with the story's own `data-glass`.
 * Console output is read from the Playwright page, so errors the browser
 * writes itself (a resource that fails to load) count, not only
 * `console.error` calls.
 *
 * The browser context defaults to `prefers-reduced-motion: reduce`. A story
 * can set `parameters.storyGate.motion: true` to mount and play with motion
 * enabled, or set it to `'both'` and use `playWithMotionPreferences` to mount
 * and play under both preferences. The gate restores reduced motion before
 * the accessibility checks and after a failed test.
 * Under reduced motion a story may not run an endless
 * animation (WCAG 2.2.2, 2.3.3) except a loader marked
 * `data-motion="essential"`, and every element reached with Tab must look
 * different when focused (WCAG 2.4.7). A transparent outline (Tailwind 3's
 * `outline-none`) or one 0 px wide counts as no outline.
 *
 * Axe cannot read a background under a gradient, and every glass part
 * (`.vllnt-glass`, `.vllnt-glass-floating`) paints its tint as one, so axe
 * leaves the contrast of text on glass `incomplete` (reason `bgGradient`).
 * The gate measures that text itself (`glass-text-contrast`): the glass
 * tint and sheen as `src/lib/glass-contrast.test.ts` stacks them, over a
 * white, a mid-grey and a black backdrop, with any translucent fill between
 * the glass and the text over it. The text fails below axe's own threshold
 * for it (4.5:1, or 3:1 for large text). Text under another gradient or image
 * stays unmeasured.
 *
 * Axe runs `target-size` (WCAG 2.5.8) through the `wcag22aa` tag. Axe has no
 * rule for WCAG 1.4.13 (content on hover or focus), so the gate checks it:
 * content a hover trigger shows must close on Escape and the same content
 * (matched by its text) must also show when keyboard focus reaches the
 * trigger, or on Enter for a disclosure trigger (`aria-expanded`,
 * `aria-haspopup`), so nothing is hover-only (docs/foundations/SPATIAL.md
 * §4.2). The keyboard target is the focusable element the pointer was on,
 * which owns what showed (a map hovered over one of its markers), else the
 * trigger or what it holds. A hover trigger is an element with a React
 * pointer or mouse enter/over/move handler, a Tooltip or HoverCard trigger,
 * an element a `role="tooltip"` names or describes, a Tailwind `group` with a
 * `group-hover:` descendant, or a `peer` with a `peer-hover:` sibling after
 * it. Content revealed by any other CSS `:hover` rule alone is not found.
 * The gate visits the first 6 triggers per story (`MAX_HOVER_TRIGGERS`; a
 * story with more gets a note in the run output) and waits up to 1.2 s for
 * content to open (`REVEAL_TIMEOUT`). Before any
 * check it waits up to 5 s for the story's images (`IMAGE_TIMEOUT`), so an
 * image landing mid-check does not read as hover content. Pointer and
 * keyboard go through the real Playwright page (`vitest-gate-commands.ts`).
 *
 * A story that needs an accessibility exception declares it where it lives,
 * with a reason the gate requires:
 *
 *   parameters: {
 *     a11y: {
 *       config: {
 *         rules: [{ id: "color-contrast", enabled: false, reason: "…" }],
 *       },
 *     },
 *   }
 *
 * `a11y.test: "off"` (or `a11y.disable: true`) skips axe for a story and also
 * needs `a11y.reason`. `a11y.motion: { reason }` allows an endless animation
 * under reduced motion, `a11y.focus: { reason }` skips the focus check and
 * `a11y.hover: { reason }` the hover-content check. `a11y.hover: { allow:
 * ["hover-dismiss"], reason }` keeps the check and drops only the listed
 * finding ids (`hover-only`, `hover-dismiss`); an allowed id the check no
 * longer finds fails the story (`stale-exception`), so a fixed story drops
 * its exception. An exception without a reason, or an empty or unknown
 * `allow`, fails the story too (`invalid-exception`).
 *
 * A planted story (`.storybook/a11y-gate.stories.tsx`) lists the findings it
 * must produce, `a11y.expect: ["target-size"]`, with an `a11y.reason`. It
 * passes only when the gate reports exactly those finding ids (a console
 * error is `console-error`), so the gate proves on every run that it still
 * catches them.
 */

interface Finding {
  id: string
  line: string
}

interface RuleException {
  enabled?: boolean
  id: string
  reason?: string
}

interface Reasoned {
  reason?: string
}

/** A hover exception: the whole check, or only the finding ids in `allow`. */
interface HoverException extends Reasoned {
  allow?: string[]
}

interface A11yParameters {
  config?: { rules?: RuleException[] }
  disable?: boolean
  expect?: string[]
  focus?: Reasoned
  hover?: HoverException
  motion?: Reasoned
  reason?: string
  test?: string
}

interface Revealed {
  html: string
  text: string
}

const AXE_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']

/** Page-scaffold rules: a story canvas is a fragment, not a document. */
const PAGE_LEVEL_RULES = [
  'bypass',
  'document-title',
  'html-has-lang',
  'landmark-one-main',
  'page-has-heading-one',
  'region',
]

const THEMES = ['light', 'dark'] as const
const MATERIALS = ['glass', 'solid'] as const
/** Most Tab stops visited per story by the focus check. */
const MAX_TAB_STOPS = 12
/** Most hover triggers visited per story by the hover-content check. */
const MAX_HOVER_TRIGGERS = 6
/** Finding ids of the hover-content check, the ones `a11y.hover.allow` takes. */
const HOVER_FINDINGS = ['hover-only', 'hover-dismiss']
/** How long hover content may take to open: a Tooltip waits 700 ms. */
const REVEAL_TIMEOUT = 1200
/** How long the gate waits for the story's images to load or fail. */
const IMAGE_TIMEOUT = 5000

const REACT_WARNING = [
  'Warning:',
  'Each child in a list',
  'validateDOMNesting',
  'aria-',
  'Unknown prop',
]

const nextFrame = (): Promise<void> =>
  new Promise((resolve) => {
    requestAnimationFrame(() => {
      resolve()
    })
  })

const delay = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms)
  })

/**
 * Polls `probe` every frame until it returns a value other than `undefined`,
 * or `timeout` ms pass (then `undefined`), like Playwright's waitForFunction.
 */
async function waitFor<T>(probe: () => T | undefined, timeout: number): Promise<T | undefined> {
  const end = performance.now() + timeout
  for (;;) {
    const value = probe()
    if (value !== undefined) return value
    if (performance.now() >= end) return undefined
    await nextFrame()
  }
}

/**
 * Reads the story's a11y exceptions. `problems` lists the ones the gate
 * refuses (no reason, an empty or unknown `hover.allow`).
 */
function exceptionsFor(parameters: StoryContext['parameters']) {
  const a11y: A11yParameters = parameters.a11y ?? {}
  const problems: string[] = []
  const skip = a11y.disable === true || a11y.test === 'off'
  if (skip && !a11y.reason) {
    problems.push('parameters.a11y disables axe without an a11y.reason')
  }
  const disabled = (a11y.config?.rules ?? []).filter((rule) => rule.enabled === false)
  const unexplained = disabled.filter((rule) => !rule.reason)
  if (unexplained.length > 0) {
    problems.push(
      `a11y.config.rules disables ${unexplained.map((rule) => rule.id).join(', ')} without a reason`,
    )
  }
  for (const key of ['motion', 'focus', 'hover'] as const) {
    if (a11y[key] !== undefined && !a11y[key]?.reason) {
      problems.push(`parameters.a11y.${key} needs a reason`)
    }
  }
  const allow = a11y.hover?.allow
  if (allow?.length === 0) {
    problems.push(
      'parameters.a11y.hover.allow is empty: list the finding ids to allow, or drop allow to skip the hover check',
    )
  }
  const unknownHover = (allow ?? []).filter((findingId) => !HOVER_FINDINGS.includes(findingId))
  if (unknownHover.length > 0) {
    problems.push(
      `parameters.a11y.hover.allow lists ${unknownHover.join(', ')}; it takes ${HOVER_FINDINGS.join(', ')}`,
    )
  }
  const expected = a11y.expect ?? []
  if (expected.length > 0 && !a11y.reason) {
    problems.push('parameters.a11y.expect needs an a11y.reason')
  }
  return {
    allowFocus: Boolean(a11y.focus),
    allowHover: a11y.hover !== undefined && allow === undefined,
    allowedHover: allow ?? [],
    allowMotion: Boolean(a11y.motion),
    disabledRules: disabled.map((rule) => rule.id),
    expected,
    problems,
    skip,
  }
}

/** Waits (at most 1s) for finite animations so axe sees settled colours. */
async function settle(): Promise<void> {
  const finite = document
    .getAnimations()
    .filter((animation) => animation.effect?.getTiming().iterations !== Infinity)
    .map((animation) => animation.finished.catch(() => undefined))
  await Promise.race([Promise.all(finite), delay(1000)])
  await nextFrame()
}

/**
 * Waits (at most `IMAGE_TIMEOUT`) until every image in the story has loaded
 * or failed, lazy ones too (made eager). An image that lands mid-check
 * resizes its box, and the hover check would read that box as content the
 * hover showed, failing the story at random (#979).
 */
async function imagesSettled(root: Element): Promise<void> {
  const pending: Promise<void>[] = []
  for (const image of root.querySelectorAll('img')) {
    image.loading = 'eager'
    if (image.complete) continue
    pending.push(
      new Promise((resolve) => {
        image.addEventListener('load', () => resolve(), { once: true })
        image.addEventListener('error', () => resolve(), { once: true })
      }),
    )
  }
  await Promise.race([Promise.all(pending), delay(IMAGE_TIMEOUT)])
  await nextFrame()
}

/**
 * Sets the theme class addon-themes puts on <html> (`dark`, or none). This
 * assumes the preview's `withThemeByClassName` maps light to no class and dark
 * to `dark`, and that nothing reads the `theme` global itself, since the
 * global is not switched. A new theme or class name must change this.
 */
async function setTheme(theme: string): Promise<void> {
  document.documentElement.classList.toggle('dark', theme === 'dark')
  await nextFrame()
  await nextFrame()
}

/**
 * Sets the material of an axe pass on <html>, as apps do: `data-glass="on"`
 * opts the whole story into glass (glass is opt-in, so without it every
 * `vllnt-glass` part that has no scope of its own draws solid), and
 * `data-glass="off"` turns every glass scope solid.
 */
async function setMaterial(material: (typeof MATERIALS)[number]): Promise<void> {
  document.documentElement.dataset.glass = material === 'glass' ? 'on' : 'off'
  await nextFrame()
}

/** Puts back the `data-glass` value <html> had before the axe passes. */
async function restoreMaterial(glass: string | undefined): Promise<void> {
  if (glass === undefined) delete document.documentElement.dataset.glass
  else document.documentElement.dataset.glass = glass
  await nextFrame()
}

/**
 * Endless animations a story would run under `prefers-reduced-motion: reduce`.
 * In test mode Storybook adds a style that pauses every animation; it is
 * switched off while the story's own CSS decides (`animation-play-state`).
 */
function endlessAnimations(): string[] {
  const pauseSheets = [...document.querySelectorAll('style')]
    .filter((node) => /animation-play-state:\s*paused\s*!important/.test(node.textContent ?? ''))
    .map((node) => node.sheet)
    .filter((sheet): sheet is CSSStyleSheet => sheet !== null && !sheet.disabled)
  for (const sheet of pauseSheets) sheet.disabled = true
  try {
    return document
      .getAnimations()
      .filter((animation) => {
        if (animation.effect?.getTiming().iterations !== Infinity) return false
        const target = animation.effect instanceof KeyframeEffect ? animation.effect.target : null
        if (!(target instanceof Element)) return animation.playState === 'running'
        if (target.closest('[data-motion="essential"]')) return false
        return getComputedStyle(target).animationPlayState.split(',')[0]?.trim() === 'running'
      })
      .map((animation) => {
        const target = animation.effect instanceof KeyframeEffect ? animation.effect.target : null
        const name =
          animation instanceof CSSAnimation ? animation.animationName : animation.id || 'animation'
        const where = target instanceof Element ? target.outerHTML.slice(0, 120) : 'unknown target'
        return `${name} on ${where}`
      })
  } finally {
    for (const sheet of pauseSheets) sheet.disabled = false
  }
}

/**
 * A computed colour with zero alpha: `rgba(0, 0, 0, 0)`, `oklch(… / 0)`. Only
 * `rgba(` takes the comma form, so `rgb(0, 0, 0)` (black) stays visible.
 */
const TRANSPARENT = /^transparent$|^rgba\(.*,\s*0\)$|\/\s*0\)$/

/** Whether the outline draws anything: a style, a width and a visible colour. */
function outlineShown(style: CSSStyleDeclaration): boolean {
  return (
    style.outlineStyle !== 'none' &&
    style.outlineWidth !== '0px' &&
    !TRANSPARENT.test(style.outlineColor)
  )
}

/**
 * The focused element's first child, when it can be seen: rendered, not
 * transparent, and more than 1 px each way (an `sr-only` child is 1 px).
 */
function seenFirstChild(element: Element): Element | null {
  const child = element.firstElementChild
  if (!child || !isVisible(child)) return null
  const box = child.getBoundingClientRect()
  return box.width > 1 && box.height > 1 ? child : null
}

/**
 * Tabs through the story and returns the stops whose look does not change
 * between focused and blurred (no outline, ring, border or fill change) on
 * the element, its parent or its first child when that child can be seen (a
 * calendar cell takes focus and rings the day button inside it).
 */
async function invisibleFocusStops(root: Element): Promise<string[]> {
  const missing: string[] = []
  const seen = new Set<string>()
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
  for (let index = 0; index < MAX_TAB_STOPS; index += 1) {
    await commands.gatePress('Tab')
    const element = document.activeElement
    if (!(element instanceof HTMLElement) || !root.contains(element)) break
    const snapshot = (): string => {
      const parts: string[] = []
      for (const node of [element, element.parentElement, seenFirstChild(element)]) {
        if (!node) continue
        const style = getComputedStyle(node)
        parts.push(
          outlineShown(style)
            ? `${style.outlineStyle} ${style.outlineWidth} ${style.outlineColor}`
            : 'none',
          style.boxShadow,
          style.borderColor,
          style.backgroundColor,
          style.color,
          style.textDecorationLine,
        )
      }
      return parts.join('|')
    }
    const focused = snapshot()
    const key = element.outerHTML.slice(0, 160)
    element.blur()
    const blurred = snapshot()
    element.focus({ focusVisible: true, preventScroll: true } as FocusOptions)
    if (seen.has(key)) break
    seen.add(key)
    if (focused === blurred) missing.push(key)
  }
  return missing
}

/** Focusable by Tab, or by arrow keys in a roving group (`tabindex="-1"`). */
const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex], [contenteditable="true"]'
const DISCLOSURE = '[aria-expanded], [aria-haspopup]:not([aria-haspopup="false"])'
const HOVER_PROP = /^on(?:Mouse|Pointer)(?:Enter|Over|Move)$/

function isVisible(element: Element): boolean {
  if (!element.checkVisibility({ opacityProperty: true, visibilityProperty: true })) {
    return false
  }
  const box = element.getBoundingClientRect()
  return box.width > 0 && box.height > 0
}

/**
 * Visible elements, less the ui-sdk live-region announcer: a visually hidden
 * status that a pending announcement can mount at any time, never content.
 */
function shownElements(): Element[] {
  return [...document.body.querySelectorAll('*')].filter(
    (element) =>
      !['SCRIPT', 'STYLE'].includes(element.tagName) &&
      !element.closest('[data-ui-sdk-announcer]') &&
      isVisible(element),
  )
}

function hasHoverProp(element: Element): boolean {
  const key = Object.keys(element).find((name) => name.startsWith('__reactProps$'))
  if (key === undefined) return false
  const props: unknown = Reflect.get(element, key)
  return (
    typeof props === 'object' &&
    props !== null &&
    Object.keys(props).some((name) => HOVER_PROP.test(name))
  )
}

function namedByTooltip(element: Element): boolean {
  return ['aria-describedby', 'aria-labelledby'].some((attribute) =>
    (element.getAttribute(attribute) ?? '')
      .split(/\s+/)
      .some((id) => id && document.getElementById(id)?.getAttribute('role') === 'tooltip'),
  )
}

/** Whether one of `element`'s classes is Tailwind's `name` or `name/<label>`. */
function hasTailwindMarker(element: Element, name: 'group' | 'peer'): boolean {
  return [...element.classList].some((value) => value === name || value.startsWith(`${name}/`))
}

/**
 * A trigger whose hover content only CSS shows: a Tailwind `group` with a
 * `group-hover:` descendant, or a `peer` with a `peer-hover:` sibling after
 * it (`.peer:hover ~ …`). Named variants (`group-hover/card:`) count too.
 */
function cssHoverTrigger(element: Element): boolean {
  if (hasTailwindMarker(element, 'group') && element.querySelector('[class*="group-hover"]')) {
    return true
  }
  if (!hasTailwindMarker(element, 'peer')) return false
  for (let next = element.nextElementSibling; next; next = next.nextElementSibling) {
    if (next.matches('[class*="peer-hover"]')) return true
  }
  return false
}

/**
 * Hover probe state: what showed before a hover (`baseline`) and the
 * innermost element under the pointer while hovering (`pointed`).
 */
const probe = { baseline: new Set<Element>(), pointed: null as Element | null }

/**
 * Marks the first `max` hover triggers `data-a11y-hover="<n>"`. Returns how
 * many it marked and how many the story has.
 */
function markTriggers(root: Element, max: number): { found: number; marked: number } {
  const triggers = [...root.querySelectorAll('*')].filter(
    (element) =>
      isVisible(element) &&
      (hasHoverProp(element) ||
        element.matches('[data-slot="tooltip-trigger"], [data-slot="hover-card-trigger"]') ||
        namedByTooltip(element) ||
        cssHoverTrigger(element)),
  )
  const marked = triggers.slice(0, max)
  marked.forEach((element, index) => {
    element.setAttribute('data-a11y-hover', String(index))
  })
  return { found: triggers.length, marked: marked.length }
}

function unmarkTriggers(): void {
  for (const element of document.querySelectorAll('[data-a11y-hover]')) {
    element.removeAttribute('data-a11y-hover')
  }
}

function takeBaseline(): void {
  probe.baseline = new Set(shownElements())
}

/**
 * Outermost elements with content that became visible since the baseline,
 * as `{ html, text }` (text trimmed, spaces collapsed).
 */
function revealed(): Revealed[] {
  const fresh = shownElements().filter((element) => !probe.baseline.has(element))
  const set = new Set(fresh)
  return fresh
    .filter((element) => !element.parentElement || !set.has(element.parentElement))
    .filter(
      (element) =>
        (element.textContent ?? '').trim() !== '' || element.matches('img, svg, [role]'),
    )
    .map((element) => ({
      html: element.outerHTML.replace(/\s+/g, ' ').slice(0, 100),
      text: (element.textContent ?? '').replace(/\s+/g, ' ').trim(),
    }))
}

/**
 * Focuses what the pointer was on while hovering, or the focusable element
 * around it: that element owns the content shown (hovering a map lands on
 * one of its markers, and a marker overlapping another takes its pointer).
 * Else the trigger, or the focusable element around it, or the disclosure
 * (else the first focusable element) inside it. Returns "none" when nothing
 * takes focus, "disclosure" when the target opens its content by Enter
 * (`aria-expanded` or `aria-haspopup`), or "focus".
 */
function focusTarget(index: number): 'disclosure' | 'focus' | 'none' {
  const trigger = document.querySelector(`[data-a11y-hover="${index}"]`)
  const underPointer = probe.pointed?.closest(FOCUSABLE)
  probe.pointed = null
  const target =
    underPointer ??
    trigger?.closest(FOCUSABLE) ??
    [...(trigger?.querySelectorAll(FOCUSABLE) ?? [])].find((element) =>
      element.matches(DISCLOSURE),
    ) ??
    trigger?.querySelector(FOCUSABLE)
  if (!(target instanceof HTMLElement || target instanceof SVGElement)) return 'none'
  target.focus({ focusVisible: true } as FocusOptions)
  if (document.activeElement !== target) return 'none'
  return target.matches(DISCLOSURE) ? 'disclosure' : 'focus'
}

function describeTrigger(index: number): string {
  const trigger = document.querySelector(`[data-a11y-hover="${index}"]`)
  return (trigger?.outerHTML ?? '').replace(/ data-a11y-hover="\d+"/, '').slice(0, 120)
}

/**
 * Waits until hover or focus content shows, and returns it (none: []). With
 * `wanted` (the texts hover revealed), only content showing one of those
 * texts counts, so a disclosure that opens something else does not pass for
 * its hover-only tooltip. Text, not the element, so a portal that mounts the
 * content again still matches.
 */
async function waitForReveal(wanted: string[] = []): Promise<Revealed[]> {
  const found = await waitFor(() => {
    const items = revealed().filter(
      (item) =>
        wanted.length === 0 ||
        wanted.some((text) => item.text === text || item.text.includes(text)),
    )
    return items.length > 0 ? items : undefined
  }, REVEAL_TIMEOUT)
  return found ?? []
}

const waitForClose = (): Promise<true | undefined> =>
  waitFor(() => (revealed().length === 0 ? true : undefined), REVEAL_TIMEOUT)

/**
 * Moves the pointer away, presses Escape (which also makes the next focus a
 * keyboard focus), blurs, and waits for what was shown to close.
 */
async function resetHover(): Promise<void> {
  await commands.gatePointerAway()
  await commands.gatePress('Escape')
  const active = document.activeElement
  if (active instanceof HTMLElement || active instanceof SVGElement) active.blur()
  await waitForClose()
  takeBaseline()
}

/**
 * WCAG 1.4.13: hovers each trigger; content it shows must close on Escape and
 * must also show by keyboard: on focus, or on Enter for a disclosure trigger.
 * Prints a note when the story has more triggers than the gate visits.
 */
async function hoverContentFindings(root: Element, id: string): Promise<Finding[]> {
  const { found, marked: count } = markTriggers(root, MAX_HOVER_TRIGGERS)
  if (found > count) {
    console.log(
      `Hover check note for ${id}: ${found} hover triggers, only the first ${count} checked (MAX_HOVER_TRIGGERS)`,
    )
  }
  const findings: Finding[] = []
  takeBaseline()
  try {
    for (let index = 0; index < count; index += 1) {
      await resetHover()
      const hovered = await commands.gateHover(`[data-a11y-hover="${index}"]`)
      if (!hovered) continue
      const content = await waitForReveal()
      const first = content[0]
      if (!first) continue
      probe.pointed = [...document.querySelectorAll(':hover')].at(-1) ?? null
      const shown = first.html
      const texts = content.map((item) => item.text).filter(Boolean)
      const where = describeTrigger(index)
      await commands.gatePress('Escape')
      if (!(await waitForClose())) {
        findings.push({
          id: 'hover-dismiss',
          line: `  [hover content] hover-dismiss: Escape does not close ${shown}, shown on hover of ${where}`,
        })
      }
      await resetHover()
      const focus = focusTarget(index)
      let byKeyboard = focus === 'none' ? [] : await waitForReveal(texts)
      if (byKeyboard.length === 0 && focus === 'disclosure') {
        await commands.gatePress('Enter')
        byKeyboard = await waitForReveal(texts)
      }
      if (byKeyboard.length === 0) {
        findings.push({
          id: 'hover-only',
          line: `  [hover content] hover-only: ${shown} shows on hover of ${where} but not by keyboard${focus === 'none' ? ' (nothing there takes focus)' : ''}`,
        })
      }
    }
  } finally {
    await resetHover().catch(() => undefined)
    unmarkTriggers()
  }
  const seen = new Set<string>()
  return findings.filter((finding) => {
    const key = finding.line.replace(/, shown on hover of .*| shows on hover of .*/, '')
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

/** Glass parts, which paint their tint as a gradient. */
const GLASS_SURFACE = '.vllnt-glass, .vllnt-glass-floating'

let colorCanvas: CanvasRenderingContext2D | null = null

/**
 * Any CSS colour (`oklch(…)`, `#rgba`, `rgb(…)`) as 8-bit sRGB and an alpha,
 * read back from a 1 px canvas. A value the canvas cannot parse reads as
 * transparent.
 */
function cssColor(value: string): Rgba {
  colorCanvas ??= Object.assign(document.createElement('canvas'), {
    height: 1,
    width: 1,
  }).getContext('2d', { willReadFrequently: true })
  if (!colorCanvas) throw new Error('The gate needs a 2D canvas to read colours')
  colorCanvas.clearRect(0, 0, 1, 1)
  colorCanvas.fillStyle = 'transparent'
  colorCanvas.fillStyle = value
  colorCanvas.fillRect(0, 0, 1, 1)
  const [red = 0, green = 0, blue = 0, alpha = 0] = colorCanvas.getImageData(0, 0, 1, 1).data
  return { alpha: alpha / 255, rgb: [red, green, blue] }
}

/**
 * Lowest contrast of `text` on `glass` over every backdrop and point of the
 * tint, with the glass part's own fill under the tint and the translucent
 * fills between the part and the text. `undefined` when one of
 * those draws a gradient or image of its own.
 */
function worstOnGlass(text: Element, glass: Element): number | undefined {
  const fills: Rgba[] = []
  for (let node: Element | null = text; node && node !== glass; node = node.parentElement) {
    const style = getComputedStyle(node)
    if (style.backgroundImage !== 'none') return undefined
    fills.unshift(cssColor(style.backgroundColor))
  }
  const surface = getComputedStyle(glass)
  const tint = {
    bottom: cssColor(surface.getPropertyValue('--vllnt-glass-tint-bottom')),
    top: cssColor(surface.getPropertyValue('--vllnt-glass-tint-top')),
  }
  const sheen = Number(surface.getPropertyValue('--material-glass-sheen-opacity'))
  const base = cssColor(surface.backgroundColor)
  const stacks = shippedStacks(tint, sheen).map(
    (stack): Stack =>
      (backdrop, step) =>
        stack(blend(backdrop, base.rgb, base.alpha), step),
  )
  const ink = cssColor(getComputedStyle(text).color)
  return worstOver(stacks, (backdrop) => {
    const under = fills.reduce((color, fill) => blend(color, fill.rgb, fill.alpha), backdrop)
    return contrast(blend(under, ink.rgb, ink.alpha), under)
  })
}

/** Axe's `color-contrast` data for a node, when it is a background gradient. */
function gradientThreshold(node: axe.NodeResult): number | undefined {
  const data: unknown = node.any.find((check) => check.id === 'color-contrast')?.data
  if (typeof data !== 'object' || data === null) return undefined
  if (!('messageKey' in data) || data.messageKey !== 'bgGradient') return undefined
  if (!('expectedContrastRatio' in data) || typeof data.expectedContrastRatio !== 'string') {
    return undefined
  }
  return Number.parseFloat(data.expectedContrastRatio)
}

/**
 * Text on glass that axe left `incomplete` for its gradient, measured by
 * `worstOnGlass` against axe's own threshold (4.5:1, large text 3:1).
 */
function glassTextFindings(incomplete: axe.Result[], pass: string): Finding[] {
  const failing: string[] = []
  for (const node of incomplete.find((result) => result.id === 'color-contrast')?.nodes ?? []) {
    const expected = gradientThreshold(node)
    const glass = node.element?.closest(GLASS_SURFACE)
    if (expected === undefined || !node.element || !glass) continue
    const ratio = worstOnGlass(node.element, glass)
    if (ratio === undefined || ratio >= expected) continue
    const shown = Math.floor(ratio * 100) / 100
    failing.push(
      `    ${node.target.join(' ')} — ${shown}:1 at worst over a white, mid-grey or black backdrop (text ${getComputedStyle(node.element).color}); expected ${expected}:1`,
    )
  }
  if (failing.length === 0) return []
  return [
    {
      id: 'glass-text-contrast',
      line: [
        `  [${pass}] glass-text-contrast: Text on a glass surface must keep its contrast over any backdrop`,
        ...failing.slice(0, 5),
      ].join('\n'),
    },
  ]
}

async function runAxe(disabled: string[]): Promise<Finding[][]> {
  const findings: Finding[][] = []
  for (const theme of THEMES) {
    await setTheme(theme)
    for (const material of MATERIALS) {
      await setMaterial(material)
      await settle()
      const result = await axe.run(document, {
        elementRef: true,
        resultTypes: ['violations', 'incomplete'],
        rules: Object.fromEntries(disabled.map((id) => [id, { enabled: false }])),
        runOnly: { type: 'tag', values: AXE_TAGS },
      })
      findings.push(
        result.violations.map((violation) => ({
          id: violation.id,
          line: [
            `  [${theme} ${material}] ${violation.id} (${violation.impact ?? 'unknown'}): ${violation.help}`,
            ...violation.nodes.slice(0, 5).map((node) => {
              const summary = (node.failureSummary ?? '').replace(/\s+/g, ' ').slice(0, 240)
              return `    ${node.target.join(' ')} — ${summary || node.html.slice(0, 160)}`
            }),
          ].join('\n'),
        })),
        glassTextFindings(result.incomplete, `${theme} ${material}`),
      )
    }
  }
  return findings
}

/**
 * Runs the a11y checks and returns their findings, with the finding ids a
 * planted story expects. Exceptions the gate refuses are the only findings
 * then (`invalid-exception`): no check runs.
 */
async function a11yFindings(
  context: StoryContext,
): Promise<{ expected: string[]; findings: Finding[] }> {
  const {
    allowFocus,
    allowHover,
    allowMotion,
    allowedHover,
    disabledRules,
    expected,
    problems,
    skip,
  } = exceptionsFor(context.parameters)
  if (problems.length > 0) {
    return {
      expected,
      findings: problems.map((problem) => ({
        id: 'invalid-exception',
        line: `  [exception] invalid-exception: ${problem}`,
      })),
    }
  }
  if (skip) return { expected, findings: [] }
  const root = context.canvasElement
  const initialTheme = document.documentElement.classList.contains('dark') ? 'dark' : 'light'
  const initialGlass = document.documentElement.dataset.glass
  const findings: Finding[] = []
  await imagesSettled(root)
  try {
    findings.push(...(await runAxe([...PAGE_LEVEL_RULES, ...disabledRules])).flat())
  } finally {
    await restoreMaterial(initialGlass)
    await setTheme(initialTheme)
  }
  if (!allowMotion) {
    findings.push(
      ...endlessAnimations().map((entry) => ({
        id: 'reduced-motion',
        line: `  [reduced motion] endless animation still runs: ${entry}`,
      })),
    )
  }
  if (!allowFocus) {
    findings.push(
      ...(await invisibleFocusStops(root)).map((entry) => ({
        id: 'focus-visible',
        line: `  [focus visible] no visible focus change on ${entry}`,
      })),
    )
  }
  if (!allowHover) {
    const hover = await hoverContentFindings(root, context.id)
    findings.push(...hover.filter((finding) => !allowedHover.includes(finding.id)))
    const stale = allowedHover.filter((allowed) => !hover.some((finding) => finding.id === allowed))
    findings.push(
      ...stale.map((allowed) => ({
        id: 'stale-exception',
        line: `  [exception] stale-exception: ${context.id} allows ${allowed} but the check no longer finds it; remove the exception`,
      })),
    )
  }
  return { expected, findings }
}

/**
 * A planted story passes only when its findings are exactly the ids it
 * expects; it then prints its report.
 */
function judgePlanted(id: string, expected: string[], findings: Finding[]): void {
  const report = findings.map((finding) => finding.line).join('\n')
  const found = new Set(findings.map((finding) => finding.id))
  const missed = expected.filter((expectedId) => !found.has(expectedId))
  if (missed.length > 0) {
    throw new Error(
      `Planted story ${id} no longer fails the gate on ${missed.join(', ')}: the check for it is broken.\n${report}`,
    )
  }
  const extra = [...found].filter((foundId) => !expected.includes(foundId))
  if (extra.length > 0) {
    throw new Error(
      `Planted story ${id} also fails on ${extra.join(', ')}, which its a11y.expect does not list: keep each planted story to its own mistake.\n${report}`,
    )
  }
  console.log(`Planted story ${id} fails the gate as expected:\n${report}`)
}

async function restoreReducedMotion(): Promise<void> {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  await commands.gateSetReducedMotion('reduce')
  // Let media-query listeners and their React updates settle before the audit.
  await nextFrame()
  await nextFrame()
}

/** Starts console capture and configures the story's motion preferences. */
export async function gateBeforeEach(context: StoryContext): Promise<void> {
  await commands.gateConsoleStart()
  const motion = context.parameters.storyGate?.motion
  if (motion !== true && motion !== 'both') return

  // Storybook can discard its cleanups when a later setup hook throws.
  onTestFinished(restoreReducedMotion)
  if (motion === 'both') {
    context.loaded.storyGateEnableMotion = () => commands.gateSetReducedMotion('no-preference')
  } else {
    await commands.gateSetReducedMotion('no-preference')
  }
}

/** ui-sdk logs its dev diagnostics 300 ms after a part mounts. */
const DIAGNOSTIC_DELAY = 350

/**
 * Storybook `afterEach`: runs the a11y gate, then reads the console output,
 * at least `DIAGNOSTIC_DELAY` after the story mounted. Stories render with
 * development builds here, so dev-only diagnostics (React key warnings,
 * `[ui-sdk] … has no accessible name`) count too. Console errors fail every
 * story and come first in the report; then React warnings, then a11y
 * findings. A planted story is judged by its `a11y.expect` ids alone, where a
 * console error is the `console-error` finding: its planted mistake can also
 * trip a React warning, which is printed with its report instead.
 */
export async function gateAfterEach(context: StoryContext): Promise<void> {
  if (context.parameters.storyGate?.motion) await restoreReducedMotion()
  const started = performance.now()
  const a11y = await a11yFindings(context).then(
    (result) => ({ error: undefined, ...result }),
    (error: unknown) => ({ error, expected: [], findings: [] }),
  )
  await delay(Math.max(0, DIAGNOSTIC_DELAY - (performance.now() - started)))
  const output = await commands.gateConsoleTake()
  const warnings = output.warnings.filter((text) =>
    REACT_WARNING.some((marker) => text.includes(marker)),
  )
  if (a11y.error !== undefined) throw a11y.error
  if (a11y.expected.length > 0) {
    if (warnings.length > 0) {
      console.log(`React warnings in ${context.id}:\n${warnings.join('\n')}`)
    }
    const consoleFindings = output.errors.map((text) => ({
      id: 'console-error',
      line: `  [console] ${text}`,
    }))
    judgePlanted(context.id, a11y.expected, [...consoleFindings, ...a11y.findings])
    return
  }
  if (output.errors.length > 0) {
    throw new Error(`Console errors in ${context.id}:\n${output.errors.join('\n')}`)
  }
  if (warnings.length > 0) {
    throw new Error(`React warnings in ${context.id}:\n${warnings.join('\n')}`)
  }
  if (a11y.findings.length > 0) {
    const report = a11y.findings.map((finding) => finding.line).join('\n')
    throw new Error(`Accessibility violations in ${context.id}:\n${report}`)
  }
}
