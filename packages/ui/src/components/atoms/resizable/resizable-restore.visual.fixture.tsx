import { useState } from "react";

import type { Layout, LayoutChangedMeta, PanelSize } from "./resizable";
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "./resizable";

type ResizableRestorePreviewProps = {
  asideDisabled?: boolean;
};

/**
 * A sidebar in pixels, a main panel and an aside in percent, with each
 * callback written to a log the page shows. Playwright CT passes props as
 * plain data, so the callbacks live in the browser here.
 */
export function ResizableRestorePreview({
  asideDisabled = false,
}: ResizableRestorePreviewProps) {
  const [log, setLog] = useState<string[]>([]);
  const add = (entry: string): void => {
    setLog((current) => [...current, entry]);
  };
  return (
    <div style={{ height: 200, width: "100%" }}>
      <ResizablePanelGroup
        onLayoutChanged={(layout: Layout, meta: LayoutChangedMeta) => {
          add(`changed ${meta.isUserInteraction ? "user" : "code"}`);
        }}
      >
        <ResizablePanel
          collapsible
          defaultSize={240}
          id="side"
          maxSize="70%"
          minSize={160}
          onResize={(size: PanelSize) => {
            add(`resize ${Math.round(size.inPixels)}`);
          }}
        />
        <ResizableHandle id="first" withHandle />
        <ResizablePanel id="main" />
        <ResizableHandle id="second" />
        <ResizablePanel defaultSize="20%" disabled={asideDisabled} id="aside" />
      </ResizablePanelGroup>
      <output data-testid="log">{log.join("|")}</output>
    </div>
  );
}
