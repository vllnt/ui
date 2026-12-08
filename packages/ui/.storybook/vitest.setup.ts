import { commands } from 'vitest/browser'

import { setStoryGateHooks } from './preview'
import { setRealKeyPress } from './real-key'
import { gateAfterEach, gateBeforeEach } from './vitest-gate'

// Addon Vitest applies the preview annotations. Only this project runs the gate.
setStoryGateHooks({ afterEach: gateAfterEach, beforeEach: gateBeforeEach })
setRealKeyPress(commands.gatePress)
