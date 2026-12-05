import type { StoryContext } from '@storybook/react-vite'
import axe from 'axe-core'
import { commands } from 'vitest/browser'

import type {} from './vitest-gate-commands'

/**
 * Story gate for the `storybook` Vitest project (`vitest.storybook.config.ts`),
 * run as Storybook `beforeEach` / `afterEach` hooks by `vitest.setup.ts`. It
 * holds the same checks as `test-runner.js`, which phase 3 of #918 deletes.
 *
 * Every story fails on console errors, React warnings and axe-core
 * violations (WCAG 2.0/2.1/2.2 A + AA), checked in the light and dark theme,
 * each with the glass and the solid material (`html[data-glass="off"]`).
 *
 * Stories render with `prefers-reduced-motion: reduce` (set on the browser
 * context in the Vitest config). Under it a story may not run an endless
 * animation (WCAG 2.2.2, 2.3.3) except a loader marked
 * `data-motion="essential"`, and every element reached with Tab must look
 * different when focused (WCAG 2.4.7).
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
 * or an element a `role="tooltip"` names or describes. Content revealed by a
 * CSS `:hover` rule alone, on an element with none of those, is not found.
 * The gate visits the first 6 triggers per story (`MAX_HOVER_TRIGGERS`) and
 * waits up to 1.2 s for content to open (`REVEAL_TIMEOUT`). Before any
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
 * `a11y.hover: { reason }` the hover-content check.
 *
 * A planted story (`.storybook/a11y-gate.stories.tsx`) lists the findings it
 * must produce, `a11y.expect: ["target-size"]`, with an `a11y.reason`. It
 * passes only when the gate reports exactly those finding ids, so the gate
 * proves on every run that it still catches them.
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

interface A11yParameters {
  config?: { rules?: RuleException[] }
  disable?: boolean
  expect?: string[]
  focus?: Reasoned
  hover?: Reasoned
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
/** How long hover content may take to open: a Tooltip waits 700 ms. */
const REVEAL_TIMEOUT = 1200
/** How long the gate waits for the story's images to load or fail. */
const IMAGE_TIMEOUT = 5000

/** Console output that fails a story, collected from `beforeEach` on. */
const consoleLog = { errors: [] as string[], warnings: [] as string[] }

const REACT_WARNING = [
  'Warning:',
  'Each child in a list',
  'validateDOMNesting',
  'aria-',
  'Unknown prop',
]

function consoleText(args: unknown[]): string {
  return args
    .map((value) => {
      if (typeof value === 'string') return value
      if (value instanceof Error) return value.stack ?? value.message
      try {
        return JSON.stringify(value) ?? String(value)
      } catch {
        return String(value)
      }
    })
    .join(' ')
}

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

function exceptionsFor(id: string, parameters: StoryContext['parameters']) {
  const a11y: A11yParameters = parameters.a11y ?? {}
  const skip = a11y.disable === true || a11y.test === 'off'
  if (skip && !a11y.reason) {
    throw new Error(`${id}: parameters.a11y disables axe without an a11y.reason`)
  }
  const disabled = (a11y.config?.rules ?? []).filter((rule) => rule.enabled === false)
  const unexplained = disabled.filter((rule) => !rule.reason)
  if (unexplained.length > 0) {
    throw new Error(
      `${id}: a11y.config.rules disables ${unexplained.map((rule) => rule.id).join(', ')} without a reason`,
    )
  }
  for (const key of ['motion', 'focus', 'hover'] as const) {
    if (a11y[key] !== undefined && !a11y[key]?.reason) {
      throw new Error(`${id}: parameters.a11y.${key} needs a reason`)
    }
  }
  const expected = a11y.expect ?? []
  if (expected.length > 0 && !a11y.reason) {
    throw new Error(`${id}: parameters.a11y.expect needs an a11y.reason`)
  }
  return {
    allowFocus: Boolean(a11y.focus),
    allowHover: Boolean(a11y.hover),
    allowMotion: Boolean(a11y.motion),
    disabledRules: disabled.map((rule) => rule.id),
    expected,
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

/** Sets the theme class addon-themes puts on <html> (`dark`, or none). */
async function setTheme(theme: string): Promise<void> {
  document.documentElement.classList.toggle('dark', theme === 'dark')
  await nextFrame()
  await nextFrame()
}

/** Turns the glass material off (solid) or back on, as apps do with `data-glass`. */
async function setMaterial(material: string): Promise<void> {
  if (material === 'solid') document.documentElement.dataset.glass = 'off'
  else delete document.documentElement.dataset.glass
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
 * Tabs through the story and returns the stops whose look does not change
 * between focused and blurred (no outline, ring, border or fill change).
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
      for (const node of [element, element.parentElement]) {
        if (!node) continue
        const style = getComputedStyle(node)
        parts.push(
          style.outlineStyle === 'none'
            ? 'none'
            : `${style.outlineStyle} ${style.outlineWidth} ${style.outlineColor}`,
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

/**
 * Hover probe state: what showed before a hover (`baseline`) and the
 * innermost element under the pointer while hovering (`pointed`).
 */
const probe = { baseline: new Set<Element>(), pointed: null as Element | null }

/** Marks up to `max` triggers `data-a11y-hover="<n>"` and returns how many. */
function markTriggers(root: Element, max: number): number {
  const triggers = [...root.querySelectorAll('*')]
    .filter(
      (element) =>
        isVisible(element) &&
        (hasHoverProp(element) ||
          element.matches('[data-slot="tooltip-trigger"], [data-slot="hover-card-trigger"]') ||
          namedByTooltip(element)),
    )
    .slice(0, max)
  triggers.forEach((element, index) => {
    element.setAttribute('data-a11y-hover', String(index))
  })
  return triggers.length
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
 */
async function hoverContentFindings(root: Element): Promise<Finding[]> {
  const count = markTriggers(root, MAX_HOVER_TRIGGERS)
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

async function runAxe(disabled: string[]): Promise<Finding[][]> {
  const findings: Finding[][] = []
  for (const theme of THEMES) {
    await setTheme(theme)
    for (const material of MATERIALS) {
      await setMaterial(material)
      await settle()
      const result = await axe.run(document, {
        resultTypes: ['violations'],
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
      )
    }
  }
  return findings
}

async function checkA11y(context: StoryContext): Promise<void> {
  const { allowFocus, allowHover, allowMotion, disabledRules, expected, skip } = exceptionsFor(
    context.id,
    context.parameters,
  )
  if (skip) return
  const root = context.canvasElement
  const initialTheme = document.documentElement.classList.contains('dark') ? 'dark' : 'light'
  const findings: Finding[] = []
  await imagesSettled(root)
  try {
    findings.push(...(await runAxe([...PAGE_LEVEL_RULES, ...disabledRules])).flat())
  } finally {
    await setMaterial('glass')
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
    findings.push(...(await hoverContentFindings(root)))
  }
  const report = findings.map((finding) => finding.line).join('\n')
  if (expected.length > 0) {
    const found = new Set(findings.map((finding) => finding.id))
    const missed = expected.filter((id) => !found.has(id))
    if (missed.length > 0) {
      throw new Error(
        `Planted story ${context.id} no longer fails the gate on ${missed.join(', ')}: the check for it is broken.\n${report}`,
      )
    }
    const extra = [...found].filter((id) => !expected.includes(id))
    if (extra.length > 0) {
      throw new Error(
        `Planted story ${context.id} also fails on ${extra.join(', ')}, which its a11y.expect does not list: keep each planted story to its own mistake.\n${report}`,
      )
    }
    console.log(`Planted story ${context.id} fails the gate as expected:\n${report}`)
    return
  }
  if (findings.length > 0) {
    throw new Error(`Accessibility violations in ${context.id}:\n${report}`)
  }
}

/**
 * Storybook `beforeEach`: collects console errors and React warnings while
 * the story renders; the returned cleanup restores the console.
 */
export function gateBeforeEach(): () => void {
  consoleLog.errors = []
  consoleLog.warnings = []
  const { error, warn } = console
  console.error = (...args: unknown[]) => {
    consoleLog.errors.push(consoleText(args))
    error.apply(console, args)
  }
  console.warn = (...args: unknown[]) => {
    const text = consoleText(args)
    if (REACT_WARNING.some((marker) => text.includes(marker))) consoleLog.warnings.push(text)
    warn.apply(console, args)
  }
  return () => {
    console.error = error
    console.warn = warn
  }
}

/** ui-sdk logs its dev diagnostics 300 ms after a part mounts. */
const DIAGNOSTIC_DELAY = 350

/**
 * Storybook `afterEach`: runs the a11y gate, then fails the story on console
 * output, read at least `DIAGNOSTIC_DELAY` after the story mounted. Stories
 * render with development builds here, so dev-only diagnostics (React key
 * warnings, `[ui-sdk] … has no accessible name`) count too. A planted story
 * is judged by its `a11y.expect` findings alone: its planted mistake can also
 * trip such a warning, which is printed with its report instead. Console
 * errors fail every story, and come first in the report.
 */
export async function gateAfterEach(context: StoryContext): Promise<void> {
  const started = performance.now()
  const a11yError = await checkA11y(context).then(
    () => undefined,
    (error: unknown) => error,
  )
  await delay(Math.max(0, DIAGNOSTIC_DELAY - (performance.now() - started)))
  if (consoleLog.errors.length > 0) {
    throw new Error(`Console errors in ${context.id}:\n${consoleLog.errors.join('\n')}`)
  }
  const a11y: A11yParameters = context.parameters.a11y ?? {}
  if (consoleLog.warnings.length > 0) {
    const warnings = `React warnings in ${context.id}:\n${consoleLog.warnings.join('\n')}`
    if ((a11y.expect ?? []).length === 0) throw new Error(warnings)
    console.log(warnings)
  }
  if (a11yError !== undefined) throw a11yError
}
