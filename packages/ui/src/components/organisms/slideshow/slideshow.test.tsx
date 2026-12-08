import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { expectUndefinedLabelsKeepDefaults } from "../../../lib/__tests__/undefined-labels";
import { FOCUS_RING } from "../../../lib/focus-ring";

import { Slideshow, type SlideshowProps } from "./slideshow";

const sections = [
  { id: "intro", title: "Intro" },
  { id: "setup", title: "Setup" },
  { id: "finish", title: "Finish" },
];

function renderSlideshow(overrides: Partial<SlideshowProps> = {}) {
  const props = {
    completedSections: new Set<string>(),
    currentIndex: 0,
    onComplete: vi.fn(),
    onExit: vi.fn(),
    onNavigate: vi.fn(),
    onToggleSection: vi.fn(),
    renderContent: (section: { title: string }) => (
      <article>{section.title} body</article>
    ),
    sections,
    title: "Tutorial",
    ...overrides,
  };

  const view = render(<Slideshow {...props} />);

  return { props, view };
}

function advanceNavigationTimer() {
  act(() => {
    vi.advanceTimersByTime(150);
  });
}

describe("Slideshow", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    document.body.style.overflow = "";
  });

  it("renders in a portal and restores body scroll lock on cleanup", () => {
    const { view } = renderSlideshow();
    expect(screen.getByText("Tutorial")).toBeInTheDocument();
    expect(screen.getByText("Intro body")).toBeInTheDocument();
    expect(document.body.style.overflow).toBe("hidden");
    view.unmount();
    expect(document.body.style.overflow).toBe("");
  });

  it("gives the header, navigation and contents controls a focus ring", () => {
    const { props, view } = renderSlideshow({
      completedSections: new Set(["intro"]),
      currentIndex: 1,
    });

    ["Open table of contents", "Exit", "Prev", "Next"].forEach((name) => {
      expect(screen.getByRole("button", { name })).toHaveClass(
        ...FOCUS_RING.split(" "),
      );
    });

    fireEvent.click(
      screen.getByRole("button", { name: "Open table of contents" }),
    );
    const toc = within(screen.getByRole("dialog"));
    [/^close$/i, /intro/i, /setup/i, /finish/i].forEach((name) => {
      expect(toc.getByRole("button", { name })).toHaveClass(
        ...FOCUS_RING.split(" "),
      );
    });
    expect(
      screen.getByRole("button", { name: "Close table of contents" }),
    ).toHaveClass(...FOCUS_RING.split(" "));
    fireEvent.click(toc.getByRole("button", { name: "Close" }));

    view.rerender(<Slideshow {...props} currentIndex={2} />);
    expect(screen.getByRole("button", { name: "Finish" })).toHaveClass(
      ...FOCUS_RING.split(" "),
    );
  });

  it("opens the completion dialog before navigating an incomplete section", () => {
    const { props } = renderSlideshow();
    fireEvent.click(screen.getByRole("button", { name: /next/i }));
    expect(
      screen.getByRole("dialog", { name: "Mark section as complete?" }),
    ).toBeInTheDocument();
    const done = screen.getByRole("button", { name: /^done/i });
    expect(done).toHaveClass(...FOCUS_RING.split(" "));
    expect(screen.getByRole("button", { name: /^skip/i })).toHaveClass(
      ...FOCUS_RING.split(" "),
    );
    expect(screen.getByRole("button", { name: "Close" })).toHaveClass(
      "focus-visible:ring-2",
      "focus-visible:ring-ring",
    );
    fireEvent.click(done);
    advanceNavigationTimer();
    expect(props.onToggleSection).toHaveBeenCalledWith("intro");
    expect(props.onNavigate).toHaveBeenCalledWith(1);
  });

  it("navigates from the table of contents after the transition delay", () => {
    const { props } = renderSlideshow();
    fireEvent.click(
      screen.getByRole("button", { name: "Open table of contents" }),
    );
    // Clicks and keys inside the panel must not close it.
    fireEvent.click(screen.getByRole("dialog"));
    fireEvent.keyDown(screen.getByRole("button", { name: "Setup" }), {
      key: "Enter",
    });
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Setup" }));
    advanceNavigationTimer();
    expect(props.onNavigate).toHaveBeenCalledWith(1);
    expect(
      screen.getByRole("button", { name: "Open table of contents" }),
    ).toBeInTheDocument();
  });

  it("handles keyboard exit and next navigation shortcuts", () => {
    const { props } = renderSlideshow({
      completedSections: new Set(["intro"]),
    });
    fireEvent.keyDown(document, { key: "ArrowRight" });
    advanceNavigationTimer();
    expect(props.onNavigate).toHaveBeenCalledWith(1);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(props.onExit).toHaveBeenCalledTimes(1);
  });
});

describe("Slideshow navigation timer", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    document.body.style.overflow = "";
  });

  it("keeps the latest navigation when the user clicks again during the transition", () => {
    const { props } = renderSlideshow({
      completedSections: new Set(["intro", "setup", "finish"]),
      currentIndex: 1,
    });

    fireEvent.click(screen.getByRole("button", { name: /next/i }));
    fireEvent.click(screen.getByRole("button", { name: /prev/i }));
    advanceNavigationTimer();

    expect(props.onNavigate).toHaveBeenCalledTimes(1);
    expect(props.onNavigate).toHaveBeenCalledWith(0);
  });

  it("drops a pending navigation when the slideshow unmounts", () => {
    const { props, view } = renderSlideshow({
      completedSections: new Set(["intro"]),
    });

    fireEvent.click(screen.getByRole("button", { name: /next/i }));
    view.unmount();
    advanceNavigationTimer();

    expect(props.onNavigate).not.toHaveBeenCalled();
  });

  it("keeps Tab inside the table of contents and restores focus on close", () => {
    renderSlideshow();
    const opener = screen.getByRole("button", {
      name: "Open table of contents",
    });
    opener.focus();
    fireEvent.click(opener);

    const dialog = screen.getByRole("dialog");
    const close = screen.getByRole("button", { name: "Close" });
    const buttons = dialog.querySelectorAll<HTMLElement>("button");
    const last = buttons.item(buttons.length - 1);
    last.focus();
    fireEvent.keyDown(last, { key: "Tab" });
    expect(dialog.contains(document.activeElement)).toBe(true);
    expect(document.activeElement).not.toBe(last);

    fireEvent.click(close);
    expect(opener).toHaveFocus();
  });

  it("closes the table of contents when the backdrop is clicked", () => {
    renderSlideshow();
    fireEvent.click(
      screen.getByRole("button", { name: "Open table of contents" }),
    );

    const backdrop = screen.getByRole("dialog").previousElementSibling;
    expect(backdrop).toHaveAttribute("aria-hidden", "true");
    if (backdrop) fireEvent.click(backdrop);

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});

it("keeps the default labels when a label is undefined (#1055)", () => {
  expectUndefinedLabelsKeepDefaults(
    (labels) => (
      <Slideshow
        completedSections={new Set<string>()}
        currentIndex={0}
        labels={labels}
        onComplete={vi.fn()}
        onExit={vi.fn()}
        onNavigate={vi.fn()}
        onToggleSection={vi.fn()}
        renderContent={(section: { title: string }) => (
          <article>{section.title} body</article>
        )}
        sections={sections}
        title="Tutorial"
      />
    ),
    {
      closeLabel: undefined,
      closeTocLabel: undefined,
      exitLabel: undefined,
      finishLabel: undefined,
      nextLabel: undefined,
      openTocLabel: undefined,
      prevLabel: undefined,
      sectionsLabel: undefined,
    },
  );
});
