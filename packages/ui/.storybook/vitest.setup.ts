import { setProjectAnnotations } from '@storybook/react-vite'
import { commands } from 'vitest/browser'

import preview from './preview'
import { setRealKeyPress } from './real-key'
import { gateAfterEach, gateBeforeEach } from './vitest-gate'

/**
 * Setup file of the `storybook` Vitest project: the preview's annotations
 * plus the story gate as Storybook hooks. They exist only in this project, so
 * the published Storybook never runs the gate.
 */
setProjectAnnotations([
  preview.composed,
  { afterEach: gateAfterEach, beforeEach: gateBeforeEach },
])

setRealKeyPress(commands.gatePress)
