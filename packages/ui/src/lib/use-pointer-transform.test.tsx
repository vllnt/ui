import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { stubAnimationFrame } from "../__tests__/stub-animation-frame";

import { usePointerTransform } from "./use-pointer-transform";

type ProbeProps = {
  compute: (pointer: { x: number; y: number }, bounds: DOMRect) => string;
  enabled?: boolean;
  keepTransform?: boolean;
};

function Probe({ compute, enabled = true, keepTransform = false }: ProbeProps) {
  const { handlePointerLeave, handlePointerMove } =
    usePointerTransform<HTMLDivElement>({ compute, enabled, keepTransform });
  return (
    <div
      data-testid="probe"
      onPointerLeave={handlePointerLeave}
      onPointerMove={handlePointerMove}
    />
  );
}

const SQUARE: DOMRect = {
  bottom: 100,
  height: 100,
  left: 0,
  right: 100,
  toJSON: () => ({}),
  top: 0,
  width: 100,
  x: 0,
  y: 0,
};

function setup(props: ProbeProps) {
  const view = render(<Probe {...props} />);
  const probe = screen.getByTestId("probe");
  vi.spyOn(probe, "getBoundingClientRect").mockReturnValue(SQUARE);
  return { probe, ...view };
}

function movePointer(target: Element, clientX: number, clientY: number): void {
  fireEvent(
    target,
    new MouseEvent("pointermove", { bubbles: true, clientX, clientY }),
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("usePointerTransform", () => {
  it("builds the transform from the latest pointer once per frame", () => {
    const frames = stubAnimationFrame();
    const compute = vi.fn(() => "scale(2)");
    const { probe } = setup({ compute });

    movePointer(probe, 10, 90);
    movePointer(probe, 60, 40);
    expect(frames.pending()).toBe(1);
    expect(probe.style.transform).toBe("");
    frames.flush();

    expect(compute).toHaveBeenCalledTimes(1);
    expect(compute).toHaveBeenCalledWith({ x: 60, y: 40 }, SQUARE);
    expect(probe.style.transform).toBe("scale(2)");
  });

  it("clears the transform and the pending frame when the pointer leaves", () => {
    const frames = stubAnimationFrame();
    const { probe } = setup({ compute: () => "scale(2)" });

    movePointer(probe, 10, 10);
    frames.flush();
    movePointer(probe, 20, 20);
    fireEvent.pointerLeave(probe);

    expect(frames.pending()).toBe(0);
    expect(probe.style.transform).toBe("");
  });

  it("skips pointer moves while disabled", () => {
    const frames = stubAnimationFrame();
    const { probe } = setup({ compute: () => "scale(2)", enabled: false });

    movePointer(probe, 10, 10);

    expect(frames.pending()).toBe(0);
    expect(probe.style.transform).toBe("");
  });

  it("leaves a transform the consumer set", () => {
    const frames = stubAnimationFrame();
    const { probe } = setup({ compute: () => "scale(2)", keepTransform: true });
    probe.style.transform = "none";

    movePointer(probe, 10, 10);
    frames.flush();
    fireEvent.pointerLeave(probe);

    expect(probe.style.transform).toBe("none");
  });

  it("cancels a pending frame on unmount", () => {
    const frames = stubAnimationFrame();
    const { probe, unmount } = setup({ compute: () => "scale(2)" });
    movePointer(probe, 10, 10);

    unmount();

    expect(frames.pending()).toBe(0);
  });
});
