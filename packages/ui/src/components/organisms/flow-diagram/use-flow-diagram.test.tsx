import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { useFlowDiagram } from "./use-flow-diagram";

const canvas = vi.hoisted(() => ({ zoom: 1 }));

vi.mock("@xyflow/react", () => ({
  getNodesBounds: vi.fn(),
  getViewportForBounds: vi.fn(),
  useReactFlow: () => ({}),
  useStore: (selector: (state: { transform: number[] }) => number) =>
    selector({ transform: [0, 0, canvas.zoom] }),
}));

function ZoomReadout() {
  const { zoom } = useFlowDiagram();
  return <output data-testid="zoom">{zoom}</output>;
}

describe("useFlowDiagram", () => {
  it("returns the zoom the canvas has, not a copy of it", () => {
    canvas.zoom = 1.5;
    const { rerender } = render(<ZoomReadout />);
    expect(screen.getByTestId("zoom")).toHaveTextContent("1.5");

    canvas.zoom = 0.7;
    rerender(<ZoomReadout />);
    expect(screen.getByTestId("zoom")).toHaveTextContent("0.7");
  });
});
