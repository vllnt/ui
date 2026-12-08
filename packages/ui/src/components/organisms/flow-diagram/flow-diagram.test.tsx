import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import type React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { FOCUS_RING } from "../../../lib/focus-ring";

import { FlowDiagram } from "./flow-diagram";
import { FlowErrorBoundary } from "./flow-error-boundary";
import type { FlowDiagramEdge, FlowDiagramNode } from "./types";

type MockFlowNode = {
  data: { description?: string; label: string };
  id: string;
  position?: { x: number; y: number };
};

type MockReactFlowProps = {
  children?: React.ReactNode;
  className?: string;
  colorMode?: string;
  edges: { id: string; source: string; target: string }[];
  nodes: MockFlowNode[];
  onNodeClick?: (event: React.MouseEvent, node: MockFlowNode) => void;
};

const flowRuntime = vi.hoisted(() => {
  const currentNodes: MockFlowNode[] = [];
  return {
    clipboardWrite: vi.fn(() => Promise.resolve()),
    currentNodes,
    fetchImage: vi.fn((input: string) =>
      Promise.resolve(
        new Response(input, {
          headers: { "content-type": "image/png" },
          status: 200,
        }),
      ),
    ),
    fitView: vi.fn(() => Promise.resolve()),
    flowLibraryLoads: 0,
    getNodesBounds: vi.fn(() => ({ height: 80, width: 120, x: 0, y: 0 })),
    getViewportForBounds: vi.fn(() => ({ x: 10, y: 20, zoom: 1.25 })),
    getZoom: vi.fn(() => 1),
    imageLibraryLoads: 0,
    toPng: vi.fn(() => Promise.resolve("data:image/png;base64,diagram")),
    zoomTo: vi.fn(() => Promise.resolve()),
  };
});

vi.mock("next-themes", () => ({
  useTheme: () => ({ resolvedTheme: "light" }),
}));

vi.mock("html-to-image", () => {
  flowRuntime.imageLibraryLoads += 1;
  return { toPng: flowRuntime.toPng };
});

vi.mock("@xyflow/react", () => {
  flowRuntime.flowLibraryLoads += 1;
  return {
    Background: () => <div data-testid="flow-background" />,
    BackgroundVariant: { Dots: "dots" },
    getNodesBounds: flowRuntime.getNodesBounds,
    getViewportForBounds: flowRuntime.getViewportForBounds,
    ReactFlow: ({
      children,
      className,
      colorMode,
      edges,
      nodes,
      onNodeClick,
    }: MockReactFlowProps) => {
      const firstNode = nodes[0];
      const handleNodeClick = (event: React.MouseEvent<HTMLButtonElement>) => {
        if (firstNode) onNodeClick?.(event, firstNode);
      };

      return (
        <div
          className={`react-flow__viewport ${className ?? ""}`}
          data-color-mode={colorMode}
          data-edge-count={edges.length}
          data-node-count={nodes.length}
          data-testid="react-flow"
        >
          <button onClick={handleNodeClick} type="button">
            Mock first node
          </button>
          {children}
        </div>
      );
    },
    ReactFlowProvider: ({ children }: { children: React.ReactNode }) => (
      <div data-testid="react-flow-provider">{children}</div>
    ),
    useReactFlow: () => ({
      fitView: flowRuntime.fitView,
      getNodes: () => flowRuntime.currentNodes,
      getZoom: flowRuntime.getZoom,
      zoomTo: flowRuntime.zoomTo,
    }),
    useStore: (selector: (state: { transform: number[] }) => number) =>
      selector({ transform: [0, 0, flowRuntime.getZoom()] }),
  };
});

class TestClipboardItem {
  readonly items: Record<string, Blob>;

  constructor(items: Record<string, Blob>) {
    this.items = items;
  }
}

const nodes: FlowDiagramNode[] = [
  {
    data: { description: "Entry point", label: "Start" },
    id: "start",
    position: { x: 0, y: 0 },
  },
  {
    data: { description: "Exit point", label: "End" },
    id: "end",
    position: { x: 220, y: 0 },
  },
];

const edges: FlowDiagramEdge[] = [
  { id: "start-end", source: "start", target: "end" },
];

// The first import transforms the canvas modules, which is slow on a busy host.
const CANVAS_LOAD_TIMEOUT = { timeout: 10_000 };

/** Renders a diagram and waits for its on-demand canvas. */
async function renderDiagram(ui: React.ReactElement) {
  const result = render(ui);
  await screen.findByTestId("react-flow", {}, CANVAS_LOAD_TIMEOUT);
  return result;
}

describe("FlowDiagram", () => {
  beforeEach(() => {
    flowRuntime.currentNodes.splice(
      0,
      flowRuntime.currentNodes.length,
      ...nodes,
    );
    vi.clearAllMocks();
    flowRuntime.getZoom.mockReturnValue(1);
    flowRuntime.clipboardWrite.mockReset();
    flowRuntime.clipboardWrite.mockResolvedValue();
    flowRuntime.toPng.mockResolvedValue("data:image/png;base64,diagram");
    vi.stubGlobal("ClipboardItem", TestClipboardItem);
    vi.stubGlobal("fetch", flowRuntime.fetchImage);
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) =>
      window.setTimeout(() => {
        callback(0);
      }, 0),
    );
    vi.stubGlobal("cancelAnimationFrame", (id: number) => {
      window.clearTimeout(id);
    });
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { write: flowRuntime.clipboardWrite },
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    document.body.style.overflow = "";
  });

  it("loads @xyflow/react on demand and holds the diagram's place meanwhile", async () => {
    expect(flowRuntime.flowLibraryLoads).toBe(0);
    render(
      <FlowDiagram edges={edges} height={320} nodes={nodes} title="Pipeline" />,
    );

    const placeholder = screen.getByRole("status");
    expect(placeholder).toHaveTextContent("Pipeline");
    expect(placeholder).toHaveTextContent("Loading diagram...");
    expect(placeholder.lastElementChild).toHaveStyle({ height: "320px" });
    expect(screen.queryByTestId("react-flow")).not.toBeInTheDocument();

    expect(
      await screen.findByTestId("react-flow", {}, CANVAS_LOAD_TIMEOUT),
    ).toBeInTheDocument();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(flowRuntime.flowLibraryLoads).toBe(1);
  });

  it("loads html-to-image only when the diagram is copied", async () => {
    await renderDiagram(<FlowDiagram allowCopy edges={edges} nodes={nodes} />);
    expect(flowRuntime.imageLibraryLoads).toBe(0);

    fireEvent.click(screen.getByLabelText("Copy as image"));

    await waitFor(() => {
      expect(flowRuntime.clipboardWrite).toHaveBeenCalledTimes(1);
    });
    expect(flowRuntime.imageLibraryLoads).toBe(1);
  });

  it("renders title, canvas sizing, controls, and graph data", async () => {
    await renderDiagram(
      <FlowDiagram
        allowCopy
        allowFullscreen
        edges={edges}
        height={320}
        nodes={nodes}
        title="Pipeline"
      />,
    );
    expect(screen.getByText("Pipeline")).toBeInTheDocument();
    const flow = screen.getByTestId("react-flow");
    expect(flow).toHaveAttribute("data-node-count", "2");
    expect(flow).toHaveAttribute("data-edge-count", "1");
    expect(flow.parentElement).toHaveStyle({ height: "320px" });
    ["Zoom in", "Zoom out", "Fit view", "Copy as image", "Fullscreen"].forEach(
      (name) => {
        expect(screen.getByRole("button", { name })).toHaveClass(
          ...FOCUS_RING.split(" "),
        );
      },
    );
  });

  it("hides controls when showControls is false", async () => {
    await renderDiagram(
      <FlowDiagram
        edges={edges}
        nodes={nodes}
        showControls={false}
        title="No controls"
      />,
    );
    expect(screen.getByText("No controls")).toBeInTheDocument();
    expect(screen.queryByLabelText("Zoom in")).not.toBeInTheDocument();
  });

  it("warns for invalid flow data", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => null);
    await renderDiagram(
      <FlowDiagram
        edges={[{ id: "missing", source: "start", target: "missing" }]}
        nodes={[{ data: { label: "Start" }, id: "start" }]}
      />,
    );

    expect(warn).toHaveBeenCalledWith(
      "[FlowDiagram] 1 edge(s) reference non-existent nodes:",
      ["missing: start -> missing"],
    );
    expect(warn).toHaveBeenCalledWith(
      "[FlowDiagram] 1 node(s) missing position:",
      ["start"],
    );
  });

  it("wires zoom, fit view, and node click handlers", async () => {
    const onNodeClick = vi.fn();

    await renderDiagram(
      <FlowDiagram edges={edges} nodes={nodes} onNodeClick={onNodeClick} />,
    );

    fireEvent.click(screen.getByLabelText("Zoom in"));
    fireEvent.click(screen.getByLabelText("Fit view"));
    fireEvent.click(screen.getByText("Mock first node"));

    expect(flowRuntime.zoomTo).toHaveBeenCalledWith(1.2, { duration: 200 });
    expect(flowRuntime.fitView).toHaveBeenCalledWith({
      duration: 200,
      padding: 0.2,
    });
    expect(onNodeClick).toHaveBeenCalledWith(nodes[0]);
  });

  it("steps the zoom buttons from the zoom the canvas has now", async () => {
    await renderDiagram(<FlowDiagram edges={edges} nodes={nodes} />);

    flowRuntime.getZoom.mockReturnValue(1.6);
    fireEvent.click(screen.getByLabelText("Zoom in"));
    expect(flowRuntime.zoomTo).toHaveBeenLastCalledWith(
      expect.closeTo(1.8, 5),
      {
        duration: 200,
      },
    );

    flowRuntime.getZoom.mockReturnValue(0.9);
    fireEvent.click(screen.getByLabelText("Zoom out"));
    expect(flowRuntime.zoomTo).toHaveBeenLastCalledWith(
      expect.closeTo(0.7, 5),
      {
        duration: 200,
      },
    );
  });

  it("keeps the zoom buttons inside the zoom limits", async () => {
    await renderDiagram(<FlowDiagram edges={edges} nodes={nodes} />);

    flowRuntime.getZoom.mockReturnValue(2);
    fireEvent.click(screen.getByLabelText("Zoom in"));
    expect(flowRuntime.zoomTo).toHaveBeenLastCalledWith(2, { duration: 200 });

    flowRuntime.getZoom.mockReturnValue(0.1);
    fireEvent.click(screen.getByLabelText("Zoom out"));
    expect(flowRuntime.zoomTo).toHaveBeenLastCalledWith(0.1, { duration: 200 });
  });

  it("opens fullscreen mode and closes it from the portal control", async () => {
    await renderDiagram(
      <FlowDiagram allowFullscreen edges={edges} nodes={nodes} />,
    );

    fireEvent.click(screen.getByLabelText("Fullscreen"));

    expect(
      await screen.findByRole("dialog", {
        name: "Flow diagram fullscreen view",
      }),
    ).toBeInTheDocument();
    await waitFor(() => {
      expect(document.documentElement.style.overflow).toBe("hidden");
    });

    fireEvent.click(screen.getByLabelText("Close fullscreen"));

    await waitFor(() => {
      expect(
        screen.queryByRole("dialog", { name: "Flow diagram fullscreen view" }),
      ).not.toBeInTheDocument();
    });
    expect(document.documentElement.style.overflow).not.toBe("hidden");
  });

  it("copies the rendered flow image to the clipboard", async () => {
    await renderDiagram(<FlowDiagram allowCopy edges={edges} nodes={nodes} />);

    fireEvent.click(screen.getByLabelText("Copy as image"));

    await waitFor(() => {
      expect(flowRuntime.clipboardWrite).toHaveBeenCalledTimes(1);
    });
    expect(flowRuntime.getNodesBounds).toHaveBeenCalledWith(nodes);
    expect(flowRuntime.getViewportForBounds).toHaveBeenCalledWith(
      { height: 80, width: 120, x: 0, y: 0 },
      1024,
      768,
      0.5,
      2,
      0.2,
    );
    expect(flowRuntime.toPng).toHaveBeenCalledWith(
      expect.any(HTMLElement),
      expect.objectContaining({
        backgroundColor: "white",
        height: 768,
        width: 1024,
      }),
    );
    expect(screen.getByLabelText("Copied!")).toBeInTheDocument();
  });

  it("reports a failed copy when the Clipboard API is missing", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(vi.fn());
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: undefined,
    });
    await renderDiagram(<FlowDiagram allowCopy edges={edges} nodes={nodes} />);

    fireEvent.click(screen.getByLabelText("Copy as image"));

    expect(await screen.findByLabelText("Copy failed")).toBeInTheDocument();
    errorSpy.mockRestore();
  });

  it("starts no reset timer when a copy finishes after unmount", async () => {
    const pendingWrite: { resolve?: () => void } = {};
    flowRuntime.clipboardWrite.mockReturnValue(
      new Promise<void>((resolve) => {
        pendingWrite.resolve = resolve;
      }),
    );
    const setTimer = vi.spyOn(globalThis, "setTimeout");
    const { unmount } = await renderDiagram(
      <FlowDiagram allowCopy edges={edges} nodes={nodes} />,
    );

    fireEvent.click(screen.getByLabelText("Copy as image"));
    await waitFor(() => {
      expect(flowRuntime.clipboardWrite).toHaveBeenCalledTimes(1);
    });
    unmount();
    await act(async () => {
      pendingWrite.resolve?.();
      await Promise.resolve();
    });

    expect(setTimer.mock.calls.some(([, delay]) => delay === 2000)).toBe(false);
    setTimer.mockRestore();
  });

  it("clears the copy-status reset timer on unmount", async () => {
    const setTimer = vi.spyOn(globalThis, "setTimeout");
    const clearTimer = vi.spyOn(globalThis, "clearTimeout");
    const { unmount } = await renderDiagram(
      <FlowDiagram allowCopy edges={edges} nodes={nodes} />,
    );

    fireEvent.click(screen.getByLabelText("Copy as image"));
    await screen.findByLabelText("Copied!");
    const resetCall = setTimer.mock.calls.findIndex(
      ([, delay]) => delay === 2000,
    );
    const resetTimer = setTimer.mock.results[resetCall]?.value;
    unmount();

    expect(resetTimer).toBeDefined();
    expect(clearTimer).toHaveBeenCalledWith(resetTimer);
    setTimer.mockRestore();
    clearTimer.mockRestore();
  });
});

describe("FlowDiagram node colours", () => {
  it("drives node colours from the card tokens in both colour modes", async () => {
    await renderDiagram(<FlowDiagram edges={[]} nodes={[]} />);
    expect(screen.getByTestId("react-flow")).toHaveClass(
      "[--xy-node-background-color:oklch(var(--card))]",
      "[--xy-node-color:oklch(var(--card-foreground))]",
    );
  });
});

it("gives the default error fallback retry button a focus ring", () => {
  using consoleError = vi.spyOn(console, "error").mockImplementation(vi.fn());
  let shouldThrow = true;

  function Diagram() {
    if (shouldThrow) throw new Error("Failed to render test diagram");
    return <p>Recovered diagram</p>;
  }

  render(
    <FlowErrorBoundary>
      <Diagram />
    </FlowErrorBoundary>,
  );

  expect(consoleError).toHaveBeenCalled();
  const retry = screen.getByRole("button", { name: "Try again" });
  expect(retry).toHaveClass(...FOCUS_RING.split(" "));
  shouldThrow = false;
  fireEvent.click(retry);
  expect(screen.getByText("Recovered diagram")).toBeInTheDocument();
});
