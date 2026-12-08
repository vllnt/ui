import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { stubAnimationFrame } from "../../../__tests__/stub-animation-frame";

import { ContentCard } from "./progress-card";

describe("ProgressCard ContentCard", () => {
  it("gives the card link a keyboard focus ring matching the card radius", () => {
    render(
      <ContentCard badgeLabel="Tutorial" description="d" href="/x" title="t" />,
    );
    expect(screen.getByRole("link")).toHaveClass(
      "block",
      "h-full",
      "rounded-lg",
      "ring-offset-background",
      "focus-visible:outline-none",
      "focus-visible:ring-2",
      "focus-visible:ring-ring",
      "focus-visible:ring-offset-2",
    );
  });

  it("is named ProgressCard, its @vllnt/ui export, so docs code shows <ProgressCard>", () => {
    expect(ContentCard.displayName).toBe("ProgressCard");
  });

  it("renders title, description, badge, metadata and tags inside an anchor to href", () => {
    render(
      <ContentCard
        badgeLabel="Tutorial"
        description="Pan, zoom, drag."
        href="/tutorials/canvas-basics"
        metadata={["30 min", "10 sections"]}
        tags={["canvas", "interaction"]}
        title="Canvas basics"
      />,
    );
    expect(screen.getByText("Canvas basics").closest("a")).toHaveAttribute(
      "href",
      "/tutorials/canvas-basics",
    );
    expect(screen.getByText("Pan, zoom, drag.")).toBeInTheDocument();
    expect(screen.getByText("Tutorial")).toBeInTheDocument();
    expect(screen.getByText(/30 min/)).toBeInTheDocument();
    expect(screen.getByText(/10 sections/)).toBeInTheDocument();
    expect(screen.getByText("canvas")).toBeInTheDocument();
    expect(screen.getByText("interaction")).toBeInTheDocument();
  });

  it("renders without optional metadata and tags", () => {
    render(
      <ContentCard badgeLabel="Tutorial" description="d" href="/x" title="t" />,
    );
    expect(screen.getByText("t").closest("a")).toHaveAttribute("href", "/x");
  });
});

describe("ContentCard progress loading", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("cancels the pending frame on unmount", () => {
    const frames = stubAnimationFrame();
    const { unmount } = render(
      <ContentCard
        badgeLabel="Guide"
        description="Read the docs."
        getProgress={() => ({ completedCount: 1, totalSections: 2 })}
        href="/docs"
        title="Docs"
      />,
    );
    expect(frames.pending()).toBe(1);

    unmount();

    expect(frames.pending()).toBe(0);
  });
});
