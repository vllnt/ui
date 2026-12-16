import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { expectUndefinedLabelsKeepDefaults } from "../../../lib/__tests__/undefined-labels";

import {
  ParallelTimeline,
  type ParallelTimelineTrack,
} from "./parallel-timeline";

const TRACKS: ParallelTimelineTrack[] = [
  {
    color: "red",
    events: [
      { id: "augustus", title: "Augustus becomes Emperor", year: -27 },
      { id: "fall", title: "Fall of Western Rome", year: 476 },
    ],
    id: "rome",
    name: "Rome",
  },
  {
    color: "amber",
    events: [
      { id: "qin", title: "Qin unifies China", year: -221 },
      { id: "han-end", title: "End of Han Dynasty", year: 220 },
    ],
    id: "china",
    name: "China",
    region: "East Asia",
  },
];

describe("ParallelTimeline", () => {
  it("renders track names, regions, events and data ids", () => {
    const { container } = render(
      <ParallelTimeline endYear={500} startYear={-500} tracks={TRACKS} />,
    );
    expect(screen.getByText("Rome")).toBeInTheDocument();
    expect(screen.getByText("China")).toBeInTheDocument();
    expect(screen.getByText("Augustus becomes Emperor")).toBeInTheDocument();
    expect(screen.getByText("Qin unifies China")).toBeInTheDocument();
    expect(screen.getByText("East Asia")).toBeInTheDocument();
    const trackNodes = container.querySelectorAll("[data-track-id]");
    expect(trackNodes.length).toBe(2);
    expect(trackNodes[0]).toHaveAttribute("data-track-id", "rome");
    expect(trackNodes[1]).toHaveAttribute("data-track-id", "china");
    expect(container.querySelectorAll("[data-event-id]").length).toBe(4);
  });

  it("renders BCE / CE on event meta lines", () => {
    render(
      <ParallelTimeline
        endYear={500}
        startYear={-500}
        tracks={[
          {
            events: [
              { id: "before", title: "Before", year: -100 },
              { id: "after", title: "After", year: 100 },
            ],
            id: "track",
            name: "Track",
          },
        ]}
      />,
    );
    expect(screen.getByText("100 BCE")).toBeInTheDocument();
    expect(screen.getByText("100 CE")).toBeInTheDocument();
  });

  it("hides events outside the visible window", () => {
    const { container } = render(
      <ParallelTimeline
        endYear={100}
        startYear={-100}
        tracks={[
          {
            events: [
              { id: "in", title: "In range", year: 0 },
              { id: "out-before", title: "Too early", year: -500 },
              { id: "out-after", title: "Too late", year: 500 },
            ],
            id: "track",
            name: "Track",
          },
        ]}
      />,
    );
    expect(container.querySelector("[data-event-id='in']")).toBeInTheDocument();
    expect(container.querySelector("[data-event-id='out-before']")).toBeNull();
    expect(container.querySelector("[data-event-id='out-after']")).toBeNull();
  });

  it("renders era bands when provided", () => {
    const { container } = render(
      <ParallelTimeline
        endYear={500}
        eras={[
          {
            color: "neutral",
            end: 500,
            id: "antiquity",
            name: "Antiquity",
            start: -500,
          },
        ]}
        startYear={-500}
        tracks={TRACKS}
      />,
    );
    expect(
      container.querySelector("[data-era-id='antiquity']"),
    ).toBeInTheDocument();
  });
});

describe("ParallelTimeline keyboard access", () => {
  it("lets keyboard users focus the horizontally scrolling region", () => {
    render(<ParallelTimeline endYear={500} startYear={-500} tracks={TRACKS} />);
    expect(screen.getByRole("region")).toHaveAttribute("tabindex", "0");
  });
});

it("keeps the default labels when a label is undefined (#1055)", () => {
  expectUndefinedLabelsKeepDefaults(
    (labels) => (
      <ParallelTimeline
        endYear={500}
        labels={labels}
        startYear={-500}
        tracks={TRACKS}
      />
    ),
    { region: undefined },
  );
});
