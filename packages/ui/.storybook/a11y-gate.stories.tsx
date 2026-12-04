import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'

import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '../src/components/atoms/tooltip/tooltip'

/**
 * Planted mistakes that prove the accessibility gate in `test-runner.js`
 * still catches them. Each story lists the findings it must produce in
 * `parameters.a11y.expect`; the runner fails the story if any is missing, so
 * a gate that stops seeing WCAG 2.5.8 or 1.4.13 fails the job.
 *
 * `!dev` keeps them out of the sidebar and search of the published Storybook,
 * `!autodocs` and `!manifest` out of the docs and the MCP manifest, and
 * `visual-skip` out of the visual diff: they show broken UI on purpose.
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
