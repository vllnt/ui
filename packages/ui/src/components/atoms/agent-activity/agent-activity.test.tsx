import { fireEvent, render, screen } from "@testing-library/react";
import type { ComponentProps, ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

import { contrast } from "../../../lib/__tests__/contrast";
import {
  type Mode,
  oklchToRgb,
  palette,
  token,
} from "../../../lib/__tests__/theme-colors";

import {
  AgentActivity,
  AgentStep,
  AgentStepDetail,
  AgentStepDuration,
  AgentStepProgress,
  AgentStepTitle,
} from "./agent-activity";

const activity = (
  step: ComponentProps<typeof AgentStep>,
  extra?: ReactNode,
  props?: ComponentProps<typeof AgentActivity>,
) => (
  <AgentActivity {...props}>
    <AgentStep {...step}>
      <AgentStepTitle>Step</AgentStepTitle>
      {extra}
    </AgentStep>
  </AgentActivity>
);

const collapsedWithDetail = (props?: ComponentProps<typeof AgentActivity>) =>
  activity(
    { defaultOpen: false, status: "completed" },
    <AgentStepDetail>Hidden detail</AgentStepDetail>,
    props,
  );

describe("AgentActivity", () => {
  it("renders the activity heading and steps", () => {
    render(
      <AgentActivity status="running">
        <AgentStep status="completed">
          <AgentStepTitle>Searching codebase</AgentStepTitle>
        </AgentStep>
        <AgentStep status="running">
          <AgentStepTitle>Writing fix</AgentStepTitle>
        </AgentStep>
      </AgentActivity>,
    );
    expect(
      screen.getByRole("heading", { level: 3, name: "Activity" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Searching codebase")).toBeInTheDocument();
    expect(screen.getByText("Writing fix")).toBeInTheDocument();
  });

  it("renders the elapsed time and aria-live=polite while running", () => {
    const { container } = render(
      activity({ status: "pending" }, null, {
        elapsed: "3.2s",
        status: "running",
      }),
    );
    expect(screen.getByLabelText("Elapsed")).toHaveTextContent("3.2s");
    expect(container.querySelector("section")).toHaveAttribute(
      "aria-live",
      "polite",
    );
  });

  it("uses aria-live=off when idle", () => {
    const { container } = render(
      activity({ status: "pending" }, null, { status: "idle" }),
    );
    expect(container.querySelector("section")).toHaveAttribute(
      "aria-live",
      "off",
    );
  });

  it.each(["pending", "running", "completed", "error", "skipped"] as const)(
    "renders status=%s with the data attribute set",
    (status) => {
      render(activity({ status }));
      expect(screen.getByText("Step").closest("li")).toHaveAttribute(
        "data-status",
        status,
      );
    },
  );

  it("renders duration alongside the title without a details toggle", () => {
    render(
      activity(
        { status: "completed" },
        <AgentStepDuration>1.2s</AgentStepDuration>,
      ),
    );
    expect(screen.getByText("1.2s")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /details/ }),
    ).not.toBeInTheDocument();
  });

  it("collapses details when defaultOpen is false, keeping aria-controls valid", () => {
    render(collapsedWithDetail());
    expect(screen.getByText("Hidden detail")).not.toBeVisible();
    const toggle = screen.getByRole("button", { name: "Show details Step" });
    const controlledId = toggle.getAttribute("aria-controls");
    expect(controlledId).toBeTruthy();
    expect(
      document.querySelector(`[id="${controlledId ?? ""}"]`),
    ).not.toBeNull();
    fireEvent.click(toggle);
    expect(screen.getByText("Hidden detail")).toBeVisible();
  });

  it("puts details passed as a mapped array in the collapsible body", () => {
    render(
      activity(
        { defaultOpen: false, status: "completed" },
        ["First detail", "Second detail"].map((text) => (
          <AgentStepDetail key={text}>{text}</AgentStepDetail>
        )),
      ),
    );
    expect(screen.getByText("First detail")).not.toBeVisible();
    expect(screen.getByText("Second detail")).not.toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Show details Step" }));
    expect(screen.getByText("First detail")).toBeVisible();
  });

  it("reports each toggle and closes the details again", () => {
    const onOpenChange = vi.fn();
    render(
      activity(
        { onOpenChange, status: "completed" },
        <AgentStepDetail>Open detail</AgentStepDetail>,
      ),
    );
    expect(screen.getByText("Open detail")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Show details Step" }));
    expect(onOpenChange).toHaveBeenLastCalledWith(false, expect.anything());
    expect(screen.getByText("Open detail")).not.toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Show details Step" }));
    expect(onOpenChange).toHaveBeenLastCalledWith(true, expect.anything());
  });

  it("follows `open` when controlled", () => {
    const { rerender } = render(
      activity(
        { open: false, status: "completed" },
        <AgentStepDetail>Controlled detail</AgentStepDetail>,
      ),
    );
    fireEvent.click(screen.getByRole("button", { name: "Show details Step" }));
    expect(screen.getByText("Controlled detail")).not.toBeVisible();
    rerender(
      activity(
        { open: true, status: "completed" },
        <AgentStepDetail>Controlled detail</AgentStepDetail>,
      ),
    );
    expect(screen.getByText("Controlled detail")).toBeVisible();
  });

  it("propagates AgentActivity labels to the step toggle", () => {
    render(
      collapsedWithDetail({
        labels: { expand: "Voir les détails" },
      }),
    );
    const toggle = screen.getByRole("button", {
      name: "Voir les détails Step",
    });
    fireEvent.click(toggle);
    expect(toggle).toHaveAccessibleName("Voir les détails Step");
    expect(toggle).toHaveAttribute("aria-expanded", "true");
  });

  it("names each details toggle by its step title, state via aria-expanded", () => {
    render(
      <AgentActivity>
        <AgentStep defaultOpen={false} status="completed">
          <AgentStepTitle>Search the docs</AgentStepTitle>
          <AgentStepDetail>Found 3 pages.</AgentStepDetail>
        </AgentStep>
        <AgentStep status="running">
          <AgentStepTitle>Write the answer</AgentStepTitle>
          <AgentStepDetail>Drafting.</AgentStepDetail>
        </AgentStep>
      </AgentActivity>,
    );
    const search = screen.getByRole("button", {
      name: "Show details Search the docs",
    });
    const write = screen.getByRole("button", {
      name: "Show details Write the answer",
    });
    expect(search).toHaveAttribute("aria-expanded", "false");
    expect(write).toHaveAttribute("aria-expanded", "true");
    fireEvent.click(search);
    expect(search).toHaveAttribute("aria-expanded", "true");
    expect(search).toHaveAccessibleName("Show details Search the docs");
    fireEvent.click(write);
    expect(write).toHaveAttribute("aria-expanded", "false");
    expect(write).toHaveAccessibleName("Show details Write the answer");
  });

  it("keeps the title id a caller sets and the default name without a title", () => {
    render(
      <AgentActivity labels={{ expand: undefined }}>
        <AgentStep status="completed">
          <AgentStepTitle id="custom-title">Search the docs</AgentStepTitle>
          <AgentStepDetail>Found 3 pages.</AgentStepDetail>
        </AgentStep>
        <AgentStep status="completed">
          <AgentStepDetail>No title here.</AgentStepDetail>
        </AgentStep>
      </AgentActivity>,
    );
    expect(
      screen.getByRole("button", { name: "Show details Search the docs" }),
    ).toHaveAttribute(
      "aria-labelledby",
      expect.stringContaining("custom-title"),
    );
    expect(
      screen.getByRole("button", { name: "Show details" }),
    ).not.toHaveAttribute("aria-labelledby");
  });

  it("keeps the toggle named when a caller passes id={undefined} to the title", () => {
    render(
      <AgentActivity>
        <AgentStep status="completed">
          <AgentStepTitle id={undefined}>Search the docs</AgentStepTitle>
          <AgentStepDetail>Found 3 pages.</AgentStepDetail>
        </AgentStep>
      </AgentActivity>,
    );
    expect(
      screen.getByRole("button", { name: "Show details Search the docs" }),
    ).toBeInTheDocument();
  });

  it("AgentStepProgress emits aria-valuenow clamped to 0–100", () => {
    const { rerender } = render(
      activity({ status: "running" }, <AgentStepProgress value={150} />),
    );
    expect(screen.getByRole("progressbar")).toHaveAttribute(
      "aria-valuenow",
      "100",
    );
    rerender(
      activity({ status: "running" }, <AgentStepProgress value={-20} />),
    );
    expect(screen.getByRole("progressbar")).toHaveAttribute(
      "aria-valuenow",
      "0",
    );
  });
});

/**
 * Contrast of a row's muted text over the page background, with the text's
 * opacity (`text-muted-foreground/80` is 80%) blended per sRGB channel the way
 * a browser draws it.
 */
function mutedTextContrast(className: string, mode: Mode): number {
  const colors = palette("default", mode);
  const surface = oklchToRgb(token(colors, "background"));
  const alpha =
    Number(/text-muted-foreground\/(\d+)/.exec(className)?.[1] ?? 100) / 100;
  const text = oklchToRgb(token(colors, "muted-foreground")).map(
    (channel, index) => channel * alpha + (surface[index] ?? 0) * (1 - alpha),
  );
  return contrast(text, surface);
}

describe("AgentStep contrast", () => {
  it.each(["light", "dark"] as const)(
    "reads a skipped step at 4.5:1 or more on the %s background",
    (mode) => {
      render(activity({ status: "skipped" }));
      const row = screen.getByText("Step").closest("li");

      expect(row).toHaveClass("text-muted-foreground");
      expect(
        mutedTextContrast(row?.className ?? "", mode),
      ).toBeGreaterThanOrEqual(4.5);
    },
  );
});
