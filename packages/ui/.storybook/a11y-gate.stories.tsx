import type { Meta, StoryObj } from '@storybook/react-vite'
import { useEffect, useState } from 'react'

import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '../src/components/atoms/tooltip/tooltip'

/**
 * Planted mistakes that prove the story gate in `vitest-gate.ts` still
 * catches them. Each story lists the findings it must produce in
 * `parameters.a11y.expect`; the gate fails the story if any is missing, so
 * a gate that stops seeing WCAG 1.4.3 on glass, 2.4.7, 2.5.8, 1.4.13 or a
 * browser console error fails the job, and also if it finds one the list leaves out, so each
 * story stays one mistake.
 *
 * `SurfaceOverHints` and `AnnouncerOnHover` are controls: they plant no
 * mistake and must pass, so the gate keeps matching hover content to the
 * right keyboard target and keeps the ui-sdk announcer out of hover content.
 *
 * `!dev` keeps them out of the sidebar and search of the published
 * Storybook, `!autodocs` out of the docs, `!manifest` out of the component
 * manifest that `@storybook/addon-mcp` serves to agents, and `visual-skip`
 * out of the visual diff: they show broken UI on purpose.
 */
const meta = {
  tags: ['!dev', '!autodocs', '!manifest', 'visual-skip'],
  title: 'A11y Gate/Planted',
} satisfies Meta

export default meta
type Story = StoryObj<typeof meta>

const tinyButton = {
  height: 16,
  lineHeight: '16px',
  padding: 0,
  width: 16,
} as const

/** WCAG 2.5.8: three 16 px buttons, 2 px apart, so none has 24 px of room. */
export const TargetUnder24px: Story = {
  parameters: {
    a11y: { expect: ['target-size'], reason: 'planted 2.5.8 failure' },
  },
  render: () => (
    <div style={{ display: 'flex', gap: 2 }}>
      <button aria-label="Bold" style={tinyButton} type="button">
        B
      </button>
      <button aria-label="Italic" style={tinyButton} type="button">
        I
      </button>
      <button aria-label="Underline" style={tinyButton} type="button">
        U
      </button>
    </div>
  ),
}

/**
 * WCAG 1.4.3 on glass: #d0d0d0 text (1.54:1 on white) on a `vllnt-glass`
 * surface. Axe leaves it `incomplete` under the gradient tint, so only the
 * gate's own glass measure (`glass-text-contrast`) fails it.
 */
export const LowContrastOnGlass: Story = {
  parameters: {
    a11y: { expect: ['glass-text-contrast'], reason: 'planted 1.4.3 failure on glass' },
  },
  render: () => (
    <div className="vllnt-glass" style={{ borderStyle: 'solid', borderWidth: 1, padding: 16 }}>
      <p style={{ color: '#d0d0d0' }}>Light grey text on a glass surface</p>
    </div>
  ),
}

/**
 * WCAG 1.4.13 and the "nothing is hover-only" rule: a Tooltip on a `<span>`,
 * which keyboard focus never reaches.
 */
export const TooltipOnHoverOnly: Story = {
  parameters: {
    a11y: { expect: ['hover-only'], reason: 'planted 1.4.13 failure' },
  },
  render: () => (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <span>Storage: 82 %</span>
        </TooltipTrigger>
        <TooltipContent>8.2 of 10 GB used</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  ),
}

/**
 * WCAG 2.4.7: a button whose only focus style is Tailwind 3's
 * `focus-visible:outline-none` (a 2 px transparent outline), so focus is
 * invisible. The `.storybook` folder is outside Tailwind's content globs, so
 * the rule is written out.
 */
export const FocusOutlineTransparent: Story = {
  parameters: {
    a11y: { expect: ['focus-visible'], reason: 'planted 2.4.7 failure' },
  },
  render: () => (
    <>
      <style>
        {
          '.planted-outline-none:focus-visible { outline: 2px solid transparent; outline-offset: 2px; }'
        }
      </style>
      <button className="planted-outline-none" style={{ minHeight: 24 }} type="button">
        Save
      </button>
    </>
  ),
}

/**
 * Control, must pass: a button whose only focus style is a solid black
 * outline. Black computes to `rgb(0, 0, 0)`, which ends in `, 0)` like a
 * transparent `rgba(…, 0)`, so the transparent-outline rule must not read it
 * as transparent.
 */
export const FocusOutlineSolidBlack: Story = {
  render: () => (
    <>
      <style>
        {
          '.control-outline-black:focus-visible { outline: 2px solid #000; outline-offset: 2px; }'
        }
      </style>
      <button className="control-outline-black" style={{ minHeight: 24 }} type="button">
        Save
      </button>
    </>
  ),
}

/**
 * The focused element's first child also counts for the focus check (a
 * calendar cell rings its day button), so its change must be visible. A
 * button whose only focus style fills a first child that renders with
 * `opacity: 0`.
 */
export const FocusOnTransparentChild: Story = {
  parameters: {
    a11y: { expect: ['focus-visible'], reason: 'planted 2.4.7 failure' },
  },
  render: () => (
    <>
      <style>
        {
          '.planted-faded-child:focus-visible { outline: none; } .planted-faded-child:focus-visible > span { background-color: #000; }'
        }
      </style>
      <button className="planted-faded-child" style={{ minHeight: 24 }} type="button">
        <span style={{ display: 'inline-block', height: 8, opacity: 0, width: 8 }} />
        Save
      </button>
    </>
  ),
}

/**
 * The same with a visually hidden (`sr-only`) first child: 1 px, clipped, so
 * its change cannot be seen.
 */
export const FocusOnScreenReaderChild: Story = {
  parameters: {
    a11y: { expect: ['focus-visible'], reason: 'planted 2.4.7 failure' },
  },
  render: () => (
    <>
      <style>
        {
          '.planted-sr-child:focus-visible { outline: none; } .planted-sr-child:focus-visible > span { background-color: #000; }'
        }
      </style>
      <button className="planted-sr-child" style={{ minHeight: 24 }} type="button">
        <span
          style={{
            clip: 'rect(0, 0, 0, 0)',
            height: 1,
            overflow: 'hidden',
            position: 'absolute',
            whiteSpace: 'nowrap',
            width: 1,
          }}
        >
          Saves the draft
        </span>
        Save
      </button>
    </>
  ),
}

/**
 * A console error the browser writes itself, not the story's code: an image
 * that fails to load (404). The gate must fail a story on it, as it does on
 * `console.error`.
 */
export const ResourceLoadFails: Story = {
  parameters: {
    a11y: { expect: ['console-error'], reason: 'planted browser console error' },
  },
  render: () => <img alt="" height={24} src="/a11y-gate-missing-image.png" width={24} />,
}

/** WCAG 1.4.13: a hand-rolled hint that opens on hover and ignores Escape. */
export const HintNotDismissible: Story = {
  parameters: {
    a11y: {
      expect: ['hover-only', 'hover-dismiss'],
      reason: 'planted 1.4.13 failure',
    },
  },
  render: function HintNotDismissible() {
    const [open, setOpen] = useState(false)
    return (
      <span
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        style={{ position: 'relative' }}
      >
        Plan: Pro
        {open ? (
          <span role="tooltip" style={{ left: 0, position: 'absolute', top: '1.5em' }}>
            Renews on 1 March
          </span>
        ) : null}
      </span>
    )
  },
}

/**
 * The `.storybook` folder is outside Tailwind's content globs, so the hint's
 * hover rule is written out. Its `group-hover:` or `peer-hover:` class is what
 * the gate looks for.
 */
const cssHintRule =
  '.planted-css-hint { display: none } .group:hover .planted-css-hint, .peer:hover ~ .planted-css-hint { display: inline }'

/**
 * WCAG 1.4.13: a hint only CSS shows, on hover of its Tailwind `group`.
 * Nothing there takes focus and CSS hover ignores Escape.
 */
export const GroupHoverHint: Story = {
  parameters: {
    a11y: {
      expect: ['hover-only', 'hover-dismiss'],
      reason: 'planted 1.4.13 failure',
    },
  },
  render: () => (
    <>
      <style>{cssHintRule}</style>
      <span className="group">
        Plan: Pro <span className="planted-css-hint group-hover:inline">renews on 1 March</span>
      </span>
    </>
  ),
}

/**
 * `a11y.hover.allow` drops only the finding ids it lists: the same hint with
 * `hover-dismiss` allowed must still fail on `hover-only`.
 */
export const HoverAllowIsNarrow: Story = {
  parameters: {
    a11y: {
      expect: ['hover-only'],
      hover: { allow: ['hover-dismiss'], reason: 'planted: allow drops only hover-dismiss' },
      reason: 'planted 1.4.13 failure',
    },
  },
  render: GroupHoverHint.render,
}

/** An empty `a11y.hover.allow` is refused, not read as "skip the check". */
export const HoverAllowEmpty: Story = {
  parameters: {
    a11y: {
      expect: ['invalid-exception'],
      hover: { allow: [], reason: 'planted: empty allow list' },
      reason: 'planted invalid exception',
    },
  },
  render: GroupHoverHint.render,
}

/**
 * An allowed hover finding the check no longer finds fails the story, so a
 * fixed story drops its exception: plain text, nothing shows on hover.
 */
export const HoverAllowStale: Story = {
  parameters: {
    a11y: {
      expect: ['stale-exception'],
      hover: { allow: ['hover-dismiss'], reason: 'planted: nothing to allow' },
      reason: 'planted stale exception',
    },
  },
  render: () => <span className="group">Plan: Pro</span>,
}

/**
 * WCAG 1.4.13: a hint only CSS shows, on hover of the `peer` button before
 * it. Focusing the button does not show it and CSS hover ignores Escape.
 */
export const PeerHoverHint: Story = {
  parameters: {
    a11y: {
      expect: ['hover-only', 'hover-dismiss'],
      reason: 'planted 1.4.13 failure',
    },
  },
  render: () => (
    <>
      <style>{cssHintRule}</style>
      <button className="peer" style={{ minHeight: 24 }} type="button">
        Storage
      </button>{' '}
      <span className="planted-css-hint peer-hover:inline">8.2 of 10 GB used</span>
    </>
  ),
}

/**
 * WCAG 1.4.13: an element that is both a `group` and a `peer`. No
 * `group-hover:` descendant, but the hint after it shows on its hover as a
 * `peer`, so the gate must check it as either, not stop at `group`.
 */
export const GroupAndPeerHoverHint: Story = {
  parameters: {
    a11y: {
      expect: ['hover-only', 'hover-dismiss'],
      reason: 'planted 1.4.13 failure',
    },
  },
  render: () => (
    <>
      <style>{cssHintRule}</style>
      <span className="group peer">Plan: Pro</span>{' '}
      <span className="planted-css-hint peer-hover:inline">renews on 1 March</span>
    </>
  ),
}

/**
 * The "Enter on a disclosure" path must not pass a hover-only tooltip: this
 * button opens a panel on Enter, but its tooltip (dismissible with Escape)
 * only ever shows on hover.
 */
export const TooltipOnDisclosure: Story = {
  parameters: {
    a11y: { expect: ['hover-only'], reason: 'planted 1.4.13 failure' },
  },
  render: function TooltipOnDisclosure() {
    const [hint, setHint] = useState(false)
    const [panel, setPanel] = useState(false)
    useEffect(() => {
      if (!hint) return
      const close = (event: KeyboardEvent): void => {
        if (event.key === 'Escape') setHint(false)
      }
      window.addEventListener('keydown', close)
      return () => {
        window.removeEventListener('keydown', close)
      }
    }, [hint])
    return (
      <div style={{ position: 'relative' }}>
        <button
          aria-controls="planted-archive-panel"
          aria-describedby="planted-archive-hint"
          aria-expanded={panel}
          onClick={() => setPanel((open) => !open)}
          onPointerEnter={() => setHint(true)}
          onPointerLeave={() => setHint(false)}
          type="button"
        >
          Archive
        </button>
        <span
          id="planted-archive-hint"
          role="tooltip"
          style={{ display: hint ? 'block' : 'none', left: 0, position: 'absolute', top: '2em' }}
        >
          Archived items are kept for 30 days
        </span>
        <div hidden={!panel} id="planted-archive-panel" style={{ marginTop: '4em' }}>
          12 items archived
        </div>
      </div>
    )
  },
}

function HintButton({ hint, label }: { hint: string; label: string }) {
  const [open, setOpen] = useState(false)
  const hintId = `control-hint-${label}`
  useEffect(() => {
    if (!open) return
    const close = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', close)
    return () => {
      window.removeEventListener('keydown', close)
    }
  }, [open])
  return (
    <span style={{ position: 'relative' }}>
      <button
        aria-describedby={hintId}
        onBlur={() => setOpen(false)}
        onFocus={() => setOpen(true)}
        onPointerEnter={() => setOpen(true)}
        onPointerLeave={() => setOpen(false)}
        style={{ minHeight: 24, minWidth: 24 }}
        type="button"
      >
        {label}
      </button>
      <span
        id={hintId}
        role="tooltip"
        style={{ display: open ? 'block' : 'none', left: 0, position: 'absolute', top: '2em' }}
      >
        {hint}
      </span>
    </span>
  )
}

/**
 * Control, must pass: a surface with its own pointer handler (like a map
 * that pans) holds three buttons whose hints show on hover and on focus.
 * Hovering the surface lands on the middle button, so the keyboard check
 * must focus that button, not the first one, and find the same hint.
 */
export const SurfaceOverHints: Story = {
  render: () => (
    <div
      onPointerMove={() => undefined}
      style={{ display: 'flex', gap: 48, justifyContent: 'center', padding: 48 }}
    >
      <HintButton hint="Opens at 9:00" label="Lyon" />
      <HintButton hint="Opens at 10:00" label="Nantes" />
      <HintButton hint="Opens at 11:00" label="Lille" />
    </div>
  ),
}

/**
 * Mounts a visually hidden `[data-ui-sdk-announcer]` status in `body` the way
 * ui-sdk does, while `announce` holds, and removes it after.
 */
function Announcer({ announce }: { announce: boolean }) {
  useEffect(() => {
    if (!announce) return
    const region = document.createElement('div')
    region.setAttribute('role', 'status')
    region.dataset.uiSdkAnnouncer = ''
    Object.assign(region.style, {
      clip: 'rect(0 0 0 0)',
      height: '1px',
      overflow: 'hidden',
      position: 'absolute',
      whiteSpace: 'nowrap',
      width: '1px',
    })
    region.textContent = 'Settings, 1 of 1'
    document.body.append(region)
    return () => {
      region.remove()
    }
  }, [announce])
  return null
}

/**
 * Control, must pass: hovering the option makes ui-sdk announce it through its
 * live-region announcer, a visually hidden status mounted in `body`. That is
 * not hover content, so the hover check must not report it (it did, as
 * hover-only and hover-dismiss, on the Command demo in CI).
 */
export const AnnouncerOnHover: Story = {
  render: function AnnouncerOnHoverStory() {
    const [announce, setAnnounce] = useState(false)
    return (
      <>
        <button
          onPointerEnter={() => setAnnounce(true)}
          style={{ minHeight: 24, minWidth: 24 }}
          type="button"
        >
          Settings
        </button>
        <Announcer announce={announce} />
      </>
    )
  },
}
