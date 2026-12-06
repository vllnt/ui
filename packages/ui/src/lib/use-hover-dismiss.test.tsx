import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { useHoverDismiss } from "./use-hover-dismiss";

function Trigger({
  enabled = true,
  onPointerEnter,
}: {
  enabled?: boolean;
  onPointerEnter?: () => void;
}) {
  const { dismissed, open, triggerProps } = useHoverDismiss<HTMLButtonElement>(
    { onPointerEnter },
    enabled,
  );
  return (
    <button
      data-dismissed={dismissed}
      data-open={open}
      type="button"
      {...triggerProps}
    >
      Trigger
    </button>
  );
}

const escape = (): void => {
  fireEvent.keyDown(window, { key: "Escape" });
};

describe("useHoverDismiss", () => {
  it("is open while hovered or focused, and closed once dismissed", () => {
    render(<Trigger />);
    const trigger = screen.getByRole("button");
    expect(trigger).toHaveAttribute("data-open", "false");
    fireEvent.pointerEnter(trigger);
    expect(trigger).toHaveAttribute("data-open", "true");
    fireEvent.focus(trigger);
    fireEvent.pointerLeave(trigger);
    expect(trigger).toHaveAttribute("data-open", "true");
    escape();
    expect(trigger).toHaveAttribute("data-open", "false");
    fireEvent.blur(trigger);
    fireEvent.focus(trigger);
    expect(trigger).toHaveAttribute("data-open", "true");
    fireEvent.blur(trigger);
    expect(trigger).toHaveAttribute("data-open", "false");
  });

  it("dismisses on Escape while hovered, until the pointer comes back", () => {
    const onPointerEnter = vi.fn();
    render(<Trigger onPointerEnter={onPointerEnter} />);
    const trigger = screen.getByRole("button");
    fireEvent.pointerEnter(trigger);
    expect(onPointerEnter).toHaveBeenCalledTimes(1);
    escape();
    expect(trigger).toHaveAttribute("data-dismissed", "true");
    fireEvent.pointerLeave(trigger);
    expect(trigger).toHaveAttribute("data-dismissed", "true");
    fireEvent.pointerEnter(trigger);
    expect(trigger).toHaveAttribute("data-dismissed", "false");
  });

  it("dismisses on Escape while focused, until focus comes back", () => {
    render(<Trigger />);
    const trigger = screen.getByRole("button");
    fireEvent.focus(trigger);
    escape();
    expect(trigger).toHaveAttribute("data-dismissed", "true");
    fireEvent.blur(trigger);
    fireEvent.focus(trigger);
    expect(trigger).toHaveAttribute("data-dismissed", "false");
  });

  it("still dismisses on Escape after the pointer leaves a focused trigger", () => {
    render(<Trigger />);
    const trigger = screen.getByRole("button");
    fireEvent.focus(trigger);
    fireEvent.pointerEnter(trigger);
    fireEvent.pointerLeave(trigger);
    escape();
    expect(trigger).toHaveAttribute("data-dismissed", "true");
  });

  it("still dismisses on Escape after a hovered trigger loses focus", () => {
    render(<Trigger />);
    const trigger = screen.getByRole("button");
    fireEvent.pointerEnter(trigger);
    fireEvent.focus(trigger);
    fireEvent.blur(trigger);
    escape();
    expect(trigger).toHaveAttribute("data-dismissed", "true");
  });

  it("ignores Escape while the trigger is neither hovered nor focused", () => {
    render(<Trigger />);
    const trigger = screen.getByRole("button");
    escape();
    fireEvent.pointerEnter(trigger);
    fireEvent.pointerLeave(trigger);
    escape();
    expect(trigger).toHaveAttribute("data-dismissed", "false");
  });

  it("ignores Escape when disabled", () => {
    render(<Trigger enabled={false} />);
    const trigger = screen.getByRole("button");
    fireEvent.pointerEnter(trigger);
    escape();
    expect(trigger).toHaveAttribute("data-dismissed", "false");
  });
});
