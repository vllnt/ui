import { act, fireEvent, render, screen } from "@testing-library/react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { expectUndefinedLabelsKeepDefaults } from "../../../lib/__tests__/undefined-labels";

import {
  InteractiveTimeline,
  type InteractiveTimelineEvent,
  InteractiveTimelineFilter,
  InteractiveTimelineToday,
  InteractiveTimelineToolbar,
  InteractiveTimelineZoomIn,
  InteractiveTimelineZoomOut,
} from "./interactive-timeline";

const TRACKS = [
  { color: "blue" as const, id: "release", label: "Releases" },
  { color: "red" as const, id: "incident", label: "Incidents" },
];

const EVENTS: InteractiveTimelineEvent[] = [
  {
    category: "feature",
    description: "Initial release",
    id: "v1",
    startDate: new Date("2024-06-01"),
    title: "v1.0",
    track: "release",
  },
  {
    category: "incident",
    endDate: new Date("2024-08-12"),
    id: "incident-1",
    startDate: new Date("2024-08-10"),
    title: "Outage",
    track: "incident",
  },
];

const CATEGORIES = [
  { color: "blue" as const, id: "feature", label: "Feature" },
  { color: "red" as const, id: "incident", label: "Incident" },
];

const TIMELINE_START = new Date("2024-01-01");
const TIMELINE_END = new Date("2025-01-01");

/** Narrowest gap between two axis label centres: one label is ~75 px wide. */
const MIN_LABEL_GAP_PX = 80;

/** Narrowest gap to the start or end label, which align their outer edge. */
const MIN_EDGE_GAP_PX = MIN_LABEL_GAP_PX * 1.5;

function formatDay(date: Date): string {
  return date.toLocaleDateString(undefined, {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

/** Renders the axis at a fixed width and reads each tick's text and x. */
function renderAxisLabels(
  start: Date,
  end: Date,
  width: number,
): { text: null | string; x: number }[] {
  const widthSpy = vi
    .spyOn(HTMLElement.prototype, "clientWidth", "get")
    .mockReturnValue(width);
  try {
    const { container, unmount } = render(
      <InteractiveTimeline
        endDate={end}
        events={[]}
        startDate={start}
        tracks={TRACKS}
      />,
    );
    const labels = [
      ...container.querySelectorAll<HTMLElement>("[data-start] > span"),
    ].map((tick) => ({
      text: tick.textContent,
      x: (Number.parseFloat(tick.style.left) / 100) * width,
    }));
    unmount();
    return labels;
  } finally {
    widthSpy.mockRestore();
  }
}

function expectReadableAxis(
  labels: { text: null | string; x: number }[],
  width: number,
): void {
  expect(labels.length).toBeGreaterThan(1);
  const next = labels.slice(1);
  const repeats = next.filter(
    (label, index) => label.text === labels[index]?.text,
  );
  const gaps = next.map(
    (label, index) => label.x - (labels[index]?.x ?? Number.NEGATIVE_INFINITY),
  );
  expect(repeats).toEqual([]);
  expect(Math.min(...gaps)).toBeGreaterThanOrEqual(MIN_LABEL_GAP_PX);
  expect(labels.at(-1)?.x).toBeLessThanOrEqual(width);
  if (labels.length > 2) {
    expect(Math.min(gaps[0] ?? 0, gaps.at(-1) ?? 0)).toBeGreaterThanOrEqual(
      MIN_EDGE_GAP_PX,
    );
  }
}

describe("InteractiveTimeline", () => {
  it("renders track labels and markers, then selects and reports a clicked marker", () => {
    const onEventClick = vi.fn();
    const { container } = render(
      <InteractiveTimeline
        endDate={TIMELINE_END}
        events={EVENTS}
        onEventClick={onEventClick}
        startDate={TIMELINE_START}
        tracks={TRACKS}
      />,
    );
    expect(screen.getByText("Releases")).toBeInTheDocument();
    expect(screen.getByText("Incidents")).toBeInTheDocument();
    expect(
      container.querySelector("[data-event-id='incident-1']"),
    ).toBeInTheDocument();
    const marker = container.querySelector("[data-event-id='v1']");
    expect(marker).not.toBeNull();
    if (marker) fireEvent.click(marker);
    expect(onEventClick).toHaveBeenCalledTimes(1);
    expect(onEventClick).toHaveBeenCalledWith(
      expect.objectContaining({ id: "v1" }),
    );
    expect(container.querySelector("[data-event-id='v1']")).toHaveAttribute(
      "data-selected",
      "true",
    );
  });

  it("hides an event tooltip on Escape until the pointer comes back (WCAG 1.4.13)", () => {
    const { container } = render(
      <InteractiveTimeline
        endDate={TIMELINE_END}
        events={EVENTS}
        startDate={TIMELINE_START}
        tracks={TRACKS}
      />,
    );
    const marker = container.querySelector("[data-event-id='v1']");
    const tooltip = container.querySelector("#v1-tooltip");
    expect(marker).not.toBeNull();
    if (!marker) return;
    fireEvent.pointerEnter(marker);
    expect(tooltip).toHaveClass("group-hover:block");
    fireEvent.keyDown(window, { key: "Escape" });
    expect(tooltip).not.toHaveClass("group-hover:block");
    fireEvent.pointerLeave(marker);
    fireEvent.pointerEnter(marker);
    expect(tooltip).toHaveClass("group-hover:block");
  });

  it("falls back to a single default track when none provided", () => {
    const { container } = render(
      <InteractiveTimeline
        endDate={TIMELINE_END}
        events={EVENTS}
        startDate={TIMELINE_START}
      />,
    );
    expect(
      container.querySelector("[data-track-id='default']"),
    ).toBeInTheDocument();
  });

  it("marks a clicked event as selected without an onEventClick handler", () => {
    const { container } = render(
      <InteractiveTimeline
        endDate={TIMELINE_END}
        events={EVENTS}
        startDate={TIMELINE_START}
        tracks={TRACKS}
      />,
    );
    const marker = container.querySelector("[data-event-id='v1']");
    if (marker) fireEvent.click(marker);
    expect(container.querySelector("[data-event-id='v1']")).toHaveAttribute(
      "data-selected",
      "true",
    );
  });

  it("hides events whose category is toggled off", () => {
    const { container } = render(
      <InteractiveTimeline
        categories={CATEGORIES}
        endDate={TIMELINE_END}
        events={EVENTS}
        startDate={TIMELINE_START}
        tracks={TRACKS}
      >
        <InteractiveTimelineToolbar>
          <InteractiveTimelineFilter categories={CATEGORIES} />
        </InteractiveTimelineToolbar>
      </InteractiveTimeline>,
    );
    const incidentChip = container.querySelector(
      "[data-category-id='incident']",
    );
    expect(incidentChip).not.toBeNull();
    if (incidentChip) fireEvent.click(incidentChip);
    expect(container.querySelector("[data-event-id='incident-1']")).toBeNull();
    expect(container.querySelector("[data-event-id='v1']")).toBeInTheDocument();
  });

  it("doubles inner width on zoom-in and halves on zoom-out", () => {
    const { container } = render(
      <InteractiveTimeline
        endDate={TIMELINE_END}
        events={EVENTS}
        startDate={TIMELINE_START}
        tracks={TRACKS}
      >
        <InteractiveTimelineToolbar>
          <InteractiveTimelineZoomIn />
          <InteractiveTimelineZoomOut />
          <InteractiveTimelineToday />
        </InteractiveTimelineToolbar>
      </InteractiveTimeline>,
    );
    const readZoom = (): string | undefined =>
      container.querySelector<HTMLElement>("[data-zoom]")?.dataset.zoom;
    expect(readZoom()).toBe("1");
    fireEvent.click(screen.getByLabelText("Zoom in"));
    expect(readZoom()).toBe("2");
    fireEvent.click(screen.getByLabelText("Zoom out"));
    expect(readZoom()).toBe("1");
  });

  it("renders the today marker when today falls in the visible window", () => {
    const now = Date.now();
    const { container } = render(
      <InteractiveTimeline
        endDate={new Date(now + 86_400_000)}
        events={[]}
        startDate={new Date(now - 86_400_000)}
        tracks={TRACKS}
      />,
    );
    expect(
      container.querySelector("[data-testid='today-marker']"),
    ).toBeInTheDocument();
  });

  it("reads the clock once so React never warns about an uncached snapshot (#988)", () => {
    const base = Date.now();
    let tick = 0;
    const nowSpy = vi.spyOn(Date, "now").mockImplementation(() => {
      tick += 1;
      return base + tick;
    });
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {
      return;
    });
    try {
      const { container } = render(
        <InteractiveTimeline
          endDate={new Date(base + 86_400_000)}
          events={[]}
          startDate={new Date(base - 86_400_000)}
          tracks={TRACKS}
        />,
      );
      expect(
        container.querySelector("[data-testid='today-marker']"),
      ).toBeInTheDocument();
      const snapshotWarnings = errorSpy.mock.calls.filter((callArguments) =>
        callArguments.some((argument) =>
          String(argument).includes("getSnapshot"),
        ),
      );
      expect(snapshotWarnings).toEqual([]);
    } finally {
      nowSpy.mockRestore();
      errorSpy.mockRestore();
    }
  });

  it("hydrates without a mismatch and shows the today marker after mount", async () => {
    const base = Date.now();
    const timeline = (
      <InteractiveTimeline
        endDate={new Date(base + 86_400_000)}
        events={[]}
        startDate={new Date(base - 86_400_000)}
        tracks={TRACKS}
      />
    );
    const html = renderToString(timeline);
    expect(html).not.toContain("today-marker");
    const host = document.createElement("div");
    host.innerHTML = html;
    document.body.append(host);
    const recoverableErrors: unknown[] = [];
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {
      return;
    });
    try {
      const root = await act(() =>
        hydrateRoot(host, timeline, {
          onRecoverableError: (error) => {
            recoverableErrors.push(error);
          },
        }),
      );
      expect(recoverableErrors).toEqual([]);
      const hydrationErrors = errorSpy.mock.calls.filter((callArguments) =>
        callArguments.some((argument) =>
          /hydrat|did not match|getSnapshot/i.test(String(argument)),
        ),
      );
      expect(hydrationErrors).toEqual([]);
      expect(
        host.querySelector("[data-testid='today-marker']"),
      ).toBeInTheDocument();
      act(() => {
        root.unmount();
      });
    } finally {
      errorSpy.mockRestore();
      host.remove();
    }
  });

  it("renders each axis tick once on a span shorter than the tick count (#991)", () => {
    const widthSpy = vi
      .spyOn(HTMLElement.prototype, "clientWidth", "get")
      .mockReturnValue(800);
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {
      return;
    });
    try {
      const { container } = render(
        <InteractiveTimeline
          endDate={new Date(2010, 0, 4)}
          events={[]}
          startDate={new Date(2010, 0, 1)}
          tracks={TRACKS}
        />,
      );
      const ticks = [
        ...container.querySelectorAll<HTMLElement>("[data-start] > span"),
      ];
      const expected = [1, 2, 3, 4].map((day) =>
        new Date(2010, 0, day).toLocaleDateString(undefined, {
          day: "2-digit",
          month: "short",
          year: "numeric",
        }),
      );
      expect(ticks.map((tick) => tick.textContent)).toEqual(expected);
      expect(
        ticks.map((tick) => Number.parseFloat(tick.style.left).toFixed(2)),
      ).toEqual(["0.00", "33.33", "66.67", "100.00"]);
      const keyWarnings = errorSpy.mock.calls.filter((callArguments) =>
        callArguments.some((argument) => String(argument).includes("same key")),
      );
      expect(keyWarnings).toEqual([]);
    } finally {
      widthSpy.mockRestore();
      errorSpy.mockRestore();
    }
  });

  it.each([
    {
      case: "an end past midnight",
      end: new Date(2010, 0, 3, 0, 30),
      start: new Date(2010, 0, 1),
      width: 800,
    },
    {
      case: "an end one day after a tick",
      end: new Date(2010, 0, 14),
      start: new Date(2010, 0, 1),
      width: 800,
    },
    {
      case: "an end past midnight on a wide axis",
      end: new Date(2010, 0, 3, 0, 30),
      start: new Date(2010, 0, 1),
      width: 25_600,
    },
  ])(
    "keeps neighbouring axis labels distinct and apart with $case (#1014)",
    ({ end, start, width }) => {
      const labels = renderAxisLabels(start, end, width);
      expect(labels.at(-1)?.text).toBe(formatDay(end));
      expectReadableAxis(labels, width);
    },
  );

  it.each([
    {
      case: "6 hours",
      end: new Date(2024, 2, 10, 12),
      start: new Date(2024, 2, 10, 6),
      width: 800,
    },
    {
      case: "36 hours",
      end: new Date(2024, 2, 11, 18),
      start: new Date(2024, 2, 10, 6),
      width: 1280,
    },
    {
      case: "9 days",
      end: new Date(2024, 4, 10),
      start: new Date(2024, 4, 1),
      width: 1280,
    },
    {
      case: "317 days at 800 px and ×32 zoom",
      end: new Date(2024, 10, 13),
      start: new Date(2024, 0, 1),
      width: 800 * 32,
    },
    {
      case: "a year",
      end: new Date(2025, 0, 1),
      start: new Date(2024, 0, 1),
      width: 800,
    },
    {
      case: "13 months",
      end: new Date(2024, 1, 20),
      start: new Date(2023, 0, 15),
      width: 2560,
    },
    {
      case: "3.5 years",
      end: new Date(2024, 0, 1),
      start: new Date(2020, 6, 1),
      width: 1920 * 8,
    },
    {
      case: "40 years",
      end: new Date(2025, 3, 1),
      start: new Date(1985, 0, 1),
      width: 1280 * 32,
    },
    {
      case: "200 years",
      end: new Date(2025, 0, 1),
      start: new Date(1825, 0, 1),
      width: 2560 * 4,
    },
    {
      case: "200 years at 2560 px and ×32 zoom",
      end: new Date(2025, 0, 1),
      start: new Date(1825, 0, 1),
      width: 2560 * 32,
    },
  ])(
    "labels the end date at the end of the axis over $case (#1020)",
    ({ end, start, width }) => {
      const labels = renderAxisLabels(start, end, width);
      expect(labels.at(-1)?.text).toBe(formatDay(end));
      if (labels.length === 1) return;
      const gaps = labels
        .slice(1)
        .map((label, index) => label.x - (labels[index]?.x ?? 0));
      expect(width - (labels.at(-1)?.x ?? 0)).toBeLessThanOrEqual(
        Math.max(...gaps),
      );
      expectReadableAxis(labels, width);
    },
  );

  it("keeps the ticks of an axis that already ends on a tick (#1020)", () => {
    const labels = renderAxisLabels(
      new Date(2010, 0, 1),
      new Date(2010, 11, 27),
      800,
    );
    expect(labels.map((label) => label.text)).toEqual(
      [0, 1, 2, 3, 4, 5].map((index) =>
        formatDay(new Date(2010, 0, 1 + 72 * index)),
      ),
    );
    expect(labels.map((label) => ((label.x / 800) * 100).toFixed(1))).toEqual([
      "0.0",
      "20.0",
      "40.0",
      "60.0",
      "80.0",
      "100.0",
    ]);
  });

  it("steps by calendar days across a DST change (#1014)", () => {
    const zone = process.env.TZ;
    process.env.TZ = "America/New_York";
    try {
      expect(new Date(2024, 10, 4).getTimezoneOffset()).toBe(300);
      const labels = renderAxisLabels(
        new Date(2024, 9, 30),
        new Date(2024, 10, 9),
        1280,
      );
      expect(labels.map((label) => label.text)).toEqual(
        [30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40].map((day) =>
          formatDay(new Date(2024, 9, day)),
        ),
      );
      expectReadableAxis(labels, 1280);
    } finally {
      if (zone === undefined) {
        delete process.env.TZ;
      } else {
        process.env.TZ = zone;
      }
    }
  });

  it("keeps labels 80 px apart over a 23-hour DST day (#1020)", () => {
    const zone = process.env.TZ;
    process.env.TZ = "America/New_York";
    try {
      expect(new Date(2024, 2, 11).getTimezoneOffset()).toBe(240);
      const labels = renderAxisLabels(
        new Date(2024, 0, 1),
        new Date(2024, 10, 13),
        800 * 32,
      );
      expect(labels.at(-1)?.text).toBe(formatDay(new Date(2024, 10, 13)));
      expectReadableAxis(labels, 800 * 32);
    } finally {
      if (zone === undefined) {
        delete process.env.TZ;
      } else {
        process.env.TZ = zone;
      }
    }
  });

  it("hides the today marker when outside the window", () => {
    const { container } = render(
      <InteractiveTimeline
        endDate={new Date("2010-12-31")}
        events={[]}
        startDate={new Date("2010-01-01")}
        tracks={TRACKS}
      />,
    );
    expect(container.querySelector("[data-testid='today-marker']")).toBeNull();
  });
});

const DAY_MS = 86_400_000;

function renderAround(at: Date): ReturnType<typeof render> {
  return render(
    <InteractiveTimeline
      endDate={new Date(at.getTime() + DAY_MS)}
      events={[]}
      startDate={new Date(at.getTime() - DAY_MS)}
      tracks={TRACKS}
    />,
  );
}

function readMarker(container: HTMLElement): HTMLElement | null {
  return container.querySelector<HTMLElement>("[data-testid='today-marker']");
}

describe("InteractiveTimeline today marker clock", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("reads the system time on a first mount", () => {
    const at = new Date("2024-06-01T12:00:00Z");
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(at);
    const { container, unmount } = renderAround(at);
    expect(readMarker(container)).not.toBeNull();
    unmount();
  });

  it("reads the clock again on a fresh mount after the system time moves", () => {
    const at = new Date("2025-03-01T12:00:00Z");
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(at);
    const { container, unmount } = renderAround(at);
    expect(readMarker(container)).not.toBeNull();
    unmount();
  });

  it("moves the marker when a minute passes", () => {
    const at = new Date("2025-03-01T12:00:00Z");
    vi.useFakeTimers();
    vi.setSystemTime(at);
    const { container, unmount } = renderAround(at);
    const before = readMarker(container)?.style.left;
    expect(before).toBe("50%");
    act(() => {
      vi.advanceTimersByTime(60_000);
    });
    expect(readMarker(container)?.style.left).not.toBe(before);
    unmount();
  });
});

it("keeps the default labels when a label is undefined (#1055)", () => {
  expectUndefinedLabelsKeepDefaults(
    (labels) => (
      <InteractiveTimeline
        endDate={new Date("2024-12-31")}
        events={[]}
        labels={labels}
        startDate={new Date("2024-01-01")}
        tracks={TRACKS}
      />
    ),
    {
      region: undefined,
      today: undefined,
      zoomIn: undefined,
      zoomOut: undefined,
    },
  );
});
