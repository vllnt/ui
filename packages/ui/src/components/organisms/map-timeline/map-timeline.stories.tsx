import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fireEvent, fn, waitFor } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";

import {
  MapTimeline,
  MapTimelineControls,
  MapTimelineEvent,
  MapTimelineLayer,
  MapTimelinePlayButton,
  MapTimelineSlider,
} from "./map-timeline";

const ROMAN_RING: [number, number][] = [
  [-9, 56],
  [10, 56],
  [40, 50],
  [40, 30],
  [10, 30],
  [-9, 36],
  [-9, 56],
];

const BYZANTINE_RING: [number, number][] = [
  [10, 45],
  [42, 45],
  [42, 30],
  [10, 30],
  [10, 45],
];

const HOLY_ROMAN_RING: [number, number][] = [
  [4, 55],
  [18, 55],
  [18, 45],
  [4, 45],
  [4, 55],
];

const meta = {
  args: {
    endYear: 2025,
    initialYear: 400,
    startYear: -500,
  },
  component: MapTimeline,
  title: "Educational/MapTimeline",
} satisfies Meta<typeof MapTimeline>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default = {
  render: (args) => (
    <MapTimeline {...args}>
      <MapTimelineLayer
        color="red"
        endYear={476}
        geometry={{ polygon: ROMAN_RING, type: "polygon" }}
        id="rome"
        label="Roman Empire"
        startYear={-27}
      />
      <MapTimelineLayer
        color="purple"
        endYear={1453}
        geometry={{ polygon: BYZANTINE_RING, type: "polygon" }}
        id="byzantium"
        label="Byzantine Empire"
        startYear={330}
      />
      <MapTimelineLayer
        color="emerald"
        endYear={1806}
        geometry={{ polygon: HOLY_ROMAN_RING, type: "polygon" }}
        id="holy-roman"
        label="Holy Roman Empire"
        startYear={800}
      />
      <MapTimelineEvent
        color="amber"
        description="Pompeii destroyed"
        id="vesuvius"
        position={[14.48, 40.75]}
        title="Vesuvius"
        toleranceYears={400}
        year={79}
      />
      <MapTimelineControls>
        <MapTimelinePlayButton />
        <MapTimelineSlider />
      </MapTimelineControls>
    </MapTimeline>
  ),
} satisfies Story;

export const RomanEra: Story = {
  args: { endYear: 600, initialYear: 100, startYear: -200 },
  render: (args) => (
    <MapTimeline {...args}>
      <MapTimelineLayer
        color="red"
        endYear={476}
        geometry={{ polygon: ROMAN_RING, type: "polygon" }}
        id="rome"
        label="Roman Empire"
        startYear={-27}
      />
      <MapTimelineEvent
        color="amber"
        description="Pompeii destroyed"
        id="vesuvius"
        position={[14.48, 40.75]}
        title="Vesuvius"
        toleranceYears={3}
        year={79}
      />
      <MapTimelineControls>
        <MapTimelinePlayButton />
        <MapTimelineSlider />
      </MapTimelineControls>
    </MapTimeline>
  ),
};

export const NoControls: Story = {
  args: { initialYear: 800 },
  render: (args) => (
    <MapTimeline {...args}>
      <MapTimelineLayer
        color="purple"
        endYear={1453}
        geometry={{ polygon: BYZANTINE_RING, type: "polygon" }}
        id="byzantium"
        label="Byzantine Empire"
        startYear={330}
      />
    </MapTimeline>
  ),
};

/**
 * Scrubs the year slider to 1500: the Roman and Byzantine layers leave the
 * map and the Holy Roman Empire stays. Then plays and pauses. Synthetic
 * arrow keys do not move a native range input, so the play function sets its
 * value the way a drag does.
 */
export const ScrubAndPlay: Story = {
  args: { onYearChange: fn() },
  play: async ({ args, canvas, canvasElement, userEvent }) => {
    const layer = (id: string) =>
      canvasElement.querySelector(`[data-layer-id="${id}"]`);
    await expect(layer("rome")).not.toBeNull();
    const slider = canvas.getByRole("slider", { name: "Year" });
    fireEvent.change(slider, { target: { value: "1500" } });
    await expect(args.onYearChange).toHaveBeenLastCalledWith(1500);
    await expect(slider).toHaveAttribute("aria-valuenow", "1500");
    await expect(layer("rome")).toBeNull();
    await expect(layer("byzantium")).toBeNull();
    await expect(layer("holy-roman")).not.toBeNull();
    await expect(
      canvasElement.querySelector("[data-current-year]"),
    ).toHaveAttribute("data-current-year", "1500");
    const play = canvas.getByRole("button", { name: "Play" });
    await userEvent.click(play);
    await expect(play).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(canvas.getByRole("button", { name: "Pause" }));
    await expect(play).toHaveAttribute("aria-pressed", "false");
  },
  render: Default.render,
  // Its play function changes the story on load: the visual diff would
  // capture it mid-play.
  tags: ["visual-skip"],
};

/** Scrubs to the Byzantine era, then plays to the final year. */
export const Demo: Story = {
  args: { endYear: 900, initialYear: 400, startYear: 400 },
  parameters: { demo: { durationMs: 5700 } },
  play: demoPlay(async (demo, { canvas }) => {
    const slider = canvas.getByRole("slider", { name: "Year" });
    const roman = () => canvas.queryByText("Roman Empire", { exact: true });
    const holyRoman = () =>
      canvas.queryByText("Holy Roman Empire", { exact: true });
    await expect(slider).toHaveAttribute("aria-valuenow", "400");
    await expect(roman()).toBeVisible();
    await expect(holyRoman()).not.toBeInTheDocument();
    await demo.drag({ element: slider, x: 0 }, { element: slider, x: 0.4 });
    // Synthetic pointer events do not move a native range input.
    fireEvent.change(slider, { target: { value: "600" } });
    await expect(slider).toHaveAttribute("aria-valuenow", "600");
    await expect(roman()).not.toBeInTheDocument();
    await expect(
      canvas.getByText("Byzantine Empire", { exact: true }),
    ).toBeVisible();
    await expect(holyRoman()).not.toBeInTheDocument();
    await demo.click(canvas.getByRole("button", { name: "Play" }));
    await waitFor(
      () => expect(slider).toHaveAttribute("aria-valuenow", "900"),
      {
        timeout: 4000,
      },
    );
    await expect(holyRoman()).toBeVisible();
    await expect(
      canvas.getByRole("button", { name: "Play", pressed: false }),
    ).toBeVisible();
  }),
  // Let the runner pace the steps and keep the map's own playback brief.
  render: (args) =>
    Default.render({ ...args, className: "mx-auto max-w-lg", speed: 60_000 }),
  tags: ["demo", "visual-skip"],
};
