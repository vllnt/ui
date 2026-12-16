import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { expectUndefinedLabelsKeepDefaults } from "../../../lib/__tests__/undefined-labels";

import {
  MapTimeline,
  MapTimelineControls,
  MapTimelineEvent,
  MapTimelineLayer,
  MapTimelinePlayButton,
  MapTimelineSlider,
} from "./map-timeline";

const ROMAN_RING: [number, number][] = [
  [-5, 50],
  [40, 50],
  [40, 30],
  [-5, 30],
  [-5, 50],
];

const renderRome = (initialYear: number) =>
  render(
    <MapTimeline endYear={500} initialYear={initialYear} startYear={-100}>
      <MapTimelineLayer
        color="red"
        endYear={476}
        geometry={{ polygon: ROMAN_RING, type: "polygon" }}
        id="rome"
        label="Roman Empire"
        startYear={-27}
      />
    </MapTimeline>,
  );

describe("MapTimeline", () => {
  it("renders a layer when the year falls inside its window", () => {
    const { container } = renderRome(100);
    expect(container.querySelector("[data-layer-id='rome']")).toHaveAttribute(
      "data-state",
      "visible",
    );
    expect(screen.getByText("Roman Empire")).toBeInTheDocument();
  });

  it("hides a layer when the year is outside its window", () => {
    const { container } = renderRome(500);
    expect(container.querySelector("[data-layer-id='rome']")).toBeNull();
  });

  it.each([
    [
      "renders an event when the year matches",
      { initialYear: 79, toleranceYears: undefined },
      true,
    ],
    [
      "renders an event within the tolerance window",
      { initialYear: 82, toleranceYears: 5 },
      true,
    ],
    [
      "hides an event outside the tolerance window",
      { initialYear: 150, toleranceYears: 5 },
      false,
    ],
  ])("%s", (_name, { initialYear, toleranceYears }, visible) => {
    const { container } = render(
      <MapTimeline endYear={200} initialYear={initialYear} startYear={0}>
        <MapTimelineEvent
          id="vesuvius"
          position={[14.48, 40.75]}
          title="Vesuvius"
          toleranceYears={toleranceYears}
          year={79}
        />
      </MapTimeline>,
    );
    const event = container.querySelector("[data-event-id='vesuvius']");
    if (visible) {
      expect(event).toBeInTheDocument();
    } else {
      expect(event).toBeNull();
    }
  });

  it("updates the visible year and fires onYearChange when the slider moves", () => {
    const onYearChange = vi.fn();
    const { container } = render(
      <MapTimeline
        endYear={500}
        initialYear={100}
        onYearChange={onYearChange}
        startYear={-100}
      >
        <MapTimelineLayer
          endYear={476}
          geometry={{ polygon: ROMAN_RING, type: "polygon" }}
          id="rome"
          startYear={-27}
        />
        <MapTimelineControls>
          <MapTimelineSlider />
        </MapTimelineControls>
      </MapTimeline>,
    );
    const slider = container.querySelector<HTMLInputElement>(
      "input[type='range']",
    );
    expect(slider).not.toBeNull();
    if (slider) fireEvent.change(slider, { target: { value: "300" } });
    expect(onYearChange).toHaveBeenCalledWith(300);
    expect(
      container.querySelector("[data-current-year='300']"),
    ).toBeInTheDocument();
  });

  it("toggles aria-pressed and the data-playing attribute on click", () => {
    render(
      <MapTimeline endYear={500} initialYear={0} startYear={0}>
        <MapTimelineControls>
          <MapTimelinePlayButton />
        </MapTimelineControls>
      </MapTimeline>,
    );
    const button = screen.getByRole("button", { name: "Play" });
    expect(button).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(button);
    const pause = screen.getByRole("button", { name: "Pause" });
    expect(pause).toHaveAttribute("aria-pressed", "true");
    expect(pause).toHaveAttribute("data-playing", "true");
  });

  it("puts mapped controls next to other children in the footer, not the stage", () => {
    const { container } = render(
      <MapTimeline endYear={500} initialYear={0} startYear={0}>
        <MapTimelineLayer
          endYear={476}
          geometry={{ polygon: ROMAN_RING, type: "polygon" }}
          id="rome"
          startYear={-27}
        />
        {["controls"].map((key) => (
          <MapTimelineControls key={key}>
            <MapTimelinePlayButton />
          </MapTimelineControls>
        ))}
      </MapTimeline>,
    );
    const button = screen.getByRole("button", { name: "Play" });
    expect(button).toBeInTheDocument();
    expect(
      container.querySelector("[data-current-year]")?.contains(button),
    ).toBe(false);
  });

  it("throws when subcomponents render outside the root", () => {
    expect(() => render(<MapTimelineSlider />)).toThrow(
      /MapTimeline subcomponent/,
    );
  });
});

it("keeps the default labels when a label is undefined (#1055)", () => {
  expectUndefinedLabelsKeepDefaults(
    (labels) => (
      <MapTimeline
        endYear={500}
        initialYear={79}
        labels={labels}
        startYear={-100}
      >
        <MapTimelineControls />
      </MapTimeline>
    ),
    { pause: undefined, play: undefined, region: undefined, slider: undefined },
  );
});
