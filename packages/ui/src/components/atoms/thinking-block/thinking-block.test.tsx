import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { stubAnimationFrame } from "../../../__tests__/stub-animation-frame";

import { ThinkingBlock } from "./thinking-block";

describe("ThinkingBlock", () => {
  it("applies custom className", () => {
    const { container } = render(<ThinkingBlock className="custom-class" />);
    expect(container.firstChild).toHaveClass("custom-class");
  });

  it("is visible when rendered", () => {
    const { container } = render(<ThinkingBlock />);
    expect(container.firstChild).toBeVisible();
  });
});

describe("ThinkingBlock toggle", () => {
  it("starts closed, opens on press and reports the change", () => {
    const onOpenChange = vi.fn();
    render(<ThinkingBlock onOpenChange={onOpenChange} thinking="Mulling" />);
    const trigger = screen.getByRole("button", { name: "Thinking" });
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByText("Mulling")).not.toBeInTheDocument();
    fireEvent.click(trigger);
    expect(onOpenChange).toHaveBeenCalledWith(true);
    expect(screen.getByText("Mulling")).toBeInTheDocument();
  });

  it("follows `open` when controlled", () => {
    const { rerender } = render(<ThinkingBlock open thinking="Mulling" />);
    expect(screen.getByText("Mulling")).toBeInTheDocument();
    rerender(<ThinkingBlock open={false} thinking="Mulling" />);
    expect(screen.queryByText("Mulling")).not.toBeInTheDocument();
  });
});

describe("ThinkingBlock auto-expand frame", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("cancels the pending frame on unmount", () => {
    const frames = stubAnimationFrame();
    const { unmount } = render(
      <ThinkingBlock isStreaming thinking="Working it out" />,
    );
    // The SDK schedules an enter frame and the streaming update.
    expect(frames.pending()).toBe(2);

    unmount();

    expect(frames.pending()).toBe(0);
  });
});
