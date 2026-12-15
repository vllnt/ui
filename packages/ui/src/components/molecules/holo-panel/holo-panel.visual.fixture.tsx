import type { ReactElement } from "react";

import { HoloPanel } from "./holo-panel";

/** Four panels nested in one stack. The cap leaves the fourth one solid. */
export function FourDeepStack(): ReactElement {
  return (
    <main className="p-8" data-testid="stack">
      <HoloPanel
        data-testid="level-1"
        headingLevel={2}
        phase="ready"
        title="Report"
      >
        <p>Report body</p>
        <HoloPanel data-testid="level-2" headingLevel={3} title="Finding">
          <p>Finding body</p>
          <HoloPanel data-testid="level-3" headingLevel={4} title="Source">
            <p>Source body</p>
            <HoloPanel data-testid="level-4" headingLevel={5} title="Quote">
              <p>Quote body</p>
            </HoloPanel>
          </HoloPanel>
        </HoloPanel>
      </HoloPanel>
    </main>
  );
}

/** One panel for each phase, so a spec reads what a screen reader would. */
export function PhaseStack(): ReactElement {
  return (
    <main className="space-y-4 p-8">
      <HoloPanel data-testid="loading" phase="loading" title="Loading panel">
        <p>Waiting for the agent</p>
      </HoloPanel>
      <HoloPanel
        data-testid="streaming"
        phase="streaming"
        title="Streaming panel"
      >
        <p>Words arrive here</p>
      </HoloPanel>
      <HoloPanel data-testid="ready" phase="ready" title="Ready panel">
        <p>Finished text</p>
      </HoloPanel>
      <HoloPanel
        data-testid="failed"
        error={{ code: "timeout", message: "The source did not answer." }}
        phase="error"
        title="Failed panel"
      >
        <p>Partial text</p>
      </HoloPanel>
    </main>
  );
}

/** One panel for each depth role, side by side. */
export function DepthRow(): ReactElement {
  return (
    <main className="grid grid-cols-5 items-start gap-4 p-16">
      <HoloPanel data-testid="depth-z-0" depth="z-0" title="z-0">
        <p>Flat</p>
      </HoloPanel>
      <HoloPanel data-testid="depth-z-1" depth="z-1" title="z-1">
        <p>2 px</p>
      </HoloPanel>
      <HoloPanel data-testid="depth-z-2" depth="z-2" title="z-2">
        <p>8 px</p>
      </HoloPanel>
      <HoloPanel data-testid="depth-z-3" depth="z-3" title="z-3">
        <p>16 px</p>
      </HoloPanel>
      <HoloPanel data-testid="depth-z-4" depth="z-4" title="z-4">
        <p>32 px</p>
      </HoloPanel>
    </main>
  );
}
