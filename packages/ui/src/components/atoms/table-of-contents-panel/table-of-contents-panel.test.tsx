import { useState } from "react";

import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  TableOfContentsPanel,
  type TOCSection,
} from "./table-of-contents-panel";

const FOCUS_RING_CLASSES = [
  "focus-visible:outline-none",
  "focus-visible:ring-2",
  "focus-visible:ring-ring",
  "focus-visible:ring-offset-2",
];

const sections: TOCSection[] = [
  { id: "intro", title: "Introduction" },
  { id: "deep-dive", title: "Deep dive" },
];

const baseProps = {
  completedSections: new Set<string>(["intro"]),
  completionCount: 1,
  currentSectionIndex: 0,
  isOpen: true,
  onClose: vi.fn(),
  onSelectSection: vi.fn(),
  sections,
  totalSections: 2,
};

describe("TableOfContentsPanel", () => {
  it("renders nothing when closed", () => {
    render(<TableOfContentsPanel {...baseProps} isOpen={false} />);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("renders the dialog with progress and sections when open", () => {
    render(<TableOfContentsPanel {...baseProps} />);
    expect(screen.getByRole("dialog")).toHaveAttribute("aria-modal", "true");
    expect(screen.getByText("Table of Contents")).toBeInTheDocument();
    expect(screen.getByText("1 / 2 (50%)")).toBeInTheDocument();
    expect(screen.getByText("Introduction")).toBeInTheDocument();
    expect(screen.getByText("Deep dive")).toBeInTheDocument();
  });

  it("selects a section and closes the panel", () => {
    const handleClose = vi.fn();
    const handleSelectSection = vi.fn();
    render(
      <TableOfContentsPanel
        {...baseProps}
        onClose={handleClose}
        onSelectSection={handleSelectSection}
      />,
    );
    fireEvent.click(screen.getByText("Deep dive"));
    expect(handleSelectSection).toHaveBeenCalledWith(1);
    expect(handleClose).toHaveBeenCalledTimes(1);
  });

  it("closes on Escape and backdrop click", () => {
    const handleClose = vi.fn();
    render(<TableOfContentsPanel {...baseProps} onClose={handleClose} />);
    const backdrop = screen.getByTestId("toc-backdrop");
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    fireEvent.pointerDown(backdrop);
    fireEvent.pointerUp(backdrop);
    fireEvent.click(backdrop);
    expect(handleClose).toHaveBeenCalledTimes(2);
  });

  it("renders the reset action only when progress exists", () => {
    const handleReset = vi.fn();
    const { rerender } = render(
      <TableOfContentsPanel {...baseProps} onReset={handleReset} />,
    );
    fireEvent.click(screen.getByText("Reset Progress"));
    expect(handleReset).toHaveBeenCalledTimes(1);
    rerender(
      <TableOfContentsPanel
        {...baseProps}
        completionCount={0}
        onReset={handleReset}
      />,
    );
    expect(screen.queryByText("Reset Progress")).not.toBeInTheDocument();
  });
});

describe("TableOfContentsPanel focus management", () => {
  // jsdom has no layout: report one client rect so ui-sdk sees the controls as visible.
  beforeEach(() => {
    vi.spyOn(Element.prototype, "getClientRects").mockReturnValue(
      Object.assign([new DOMRect(0, 0, 1, 1)], { item: () => null }),
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  function Harness() {
    const [open, setOpen] = useState(false);
    return (
      <>
        <button
          onClick={() => {
            setOpen(true);
          }}
          type="button"
        >
          opener
        </button>
        <TableOfContentsPanel
          {...baseProps}
          isOpen={open}
          onClose={() => {
            setOpen(false);
          }}
        />
      </>
    );
  }

  it("keeps Tab inside the panel and returns focus to the opener", async () => {
    render(<Harness />);
    const opener = screen.getByRole("button", { name: "opener" });
    opener.focus();
    fireEvent.click(opener);
    const close = await screen.findByRole("button", {
      name: "Close table of contents",
    });
    await waitFor(() => {
      expect(close).toHaveFocus();
    });

    const panel = screen.getByRole("dialog");
    const buttons = panel.querySelectorAll<HTMLElement>("button");
    const last = buttons.item(buttons.length - 1);
    last.focus();
    fireEvent.keyDown(last, { key: "Tab" });
    expect(panel.contains(document.activeElement)).toBe(true);
    expect(document.activeElement).not.toBe(opener);
    fireEvent.keyDown(document.activeElement ?? document.body, {
      key: "Tab",
      shiftKey: true,
    });
    expect(panel.contains(document.activeElement)).toBe(true);

    fireEvent.click(close);
    await waitFor(() => {
      expect(opener).toHaveFocus();
    });
  });
});

describe("TableOfContentsPanel open and onOpenChange", () => {
  it("opens with open, and reports a close through onOpenChange and onClose", () => {
    const handleClose = vi.fn();
    const handleOpenChange = vi.fn();
    render(
      <TableOfContentsPanel
        {...baseProps}
        isOpen={undefined}
        onClose={handleClose}
        onOpenChange={handleOpenChange}
        open
      />,
    );

    fireEvent.click(screen.getByLabelText("Close table of contents"));

    expect(handleOpenChange).toHaveBeenCalledWith(false);
    expect(handleClose).toHaveBeenCalledTimes(1);
  });

  it("draws one close button, the header's, and the glass scrim", () => {
    render(<TableOfContentsPanel {...baseProps} />);

    expect(screen.getAllByRole("button", { name: /close/i })).toHaveLength(1);
    expect(screen.getByTestId("toc-backdrop")).toHaveClass("vllnt-glass-scrim");
  });
});

it("TableOfContentsPanel shows the --ring focus ring on close, sections and reset", () => {
  render(<TableOfContentsPanel {...baseProps} onReset={vi.fn()} />);
  const buttons = within(screen.getByRole("dialog")).getAllByRole("button");
  expect(buttons.map((button) => button.textContent)).toEqual([
    "",
    "Introduction",
    "2Deep dive",
    "Reset Progress",
  ]);
  buttons.forEach((button) => {
    expect(button).toHaveClass(...FOCUS_RING_CLASSES);
  });
});
