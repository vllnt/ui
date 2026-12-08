import * as React from "react";

import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";

import { withWrapper } from "../../../../.storybook/decorators";
import { demoPlay } from "../../../../.storybook/demo";

import { RunTimeline, type RunTimelinePhase } from "./run-timeline";

const noop = (): void => undefined;

const meta = {
  args: {
    cursor: 1800,
    end: 3600,
    formatValue: (v: number) => `${Math.round(v / 60)}m`,
    lanes: [
      { id: "ingest", label: "Ingest" },
      { id: "rank", label: "Rank" },
      { id: "emit", label: "Emit" },
    ],
    phases: [
      {
        end: 600,
        id: "i1",
        label: "load",
        laneId: "ingest",
        onActivate: noop,
        start: 0,
        state: "complete",
      },
      {
        end: 720,
        id: "i2",
        label: "tag",
        laneId: "ingest",
        onActivate: noop,
        start: 600,
        state: "complete",
      },
      {
        end: 2200,
        id: "r1",
        label: "score",
        laneId: "rank",
        onActivate: noop,
        start: 800,
        state: "running",
      },
      {
        end: 1500,
        id: "r2",
        label: "filter",
        laneId: "rank",
        onActivate: noop,
        start: 1200,
        state: "failed",
      },
      {
        end: 3600,
        id: "e1",
        label: "publish",
        laneId: "emit",
        onActivate: noop,
        start: 2300,
        state: "queued",
      },
    ],
    start: 0,
  },
  component: RunTimeline,
  decorators: [withWrapper("w-[540px]")],
  title: "Canvas/RunTimeline",
} satisfies Meta<typeof RunTimeline>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const SingleLane: Story = {
  args: {
    lanes: undefined,
    phases: [
      { end: 1200, id: "1", label: "warm", start: 0, state: "complete" },
      { end: 2400, id: "2", label: "run", start: 1200, state: "running" },
      { end: 3600, id: "3", label: "cool", start: 2400, state: "queued" },
    ],
  },
};

export const NoCursor: Story = { args: { cursor: undefined } };
export const Empty: Story = { args: { phases: [] } };

const activateLoad = fn();
const activateScore = fn();

/**
 * A phase with `onActivate` is a button named by its state, span and label.
 * Tab starts at the first phase, Enter activates it, and a click on another
 * phase calls only that phase's handler.
 */
export const ActivatePhase: Story = {
  args: {
    phases: [
      {
        end: 600,
        id: "i1",
        label: "load",
        laneId: "ingest",
        onActivate: activateLoad,
        start: 0,
        state: "complete",
      },
      {
        end: 2200,
        id: "r1",
        label: "score",
        laneId: "rank",
        onActivate: activateScore,
        start: 800,
        state: "running",
      },
      { end: 3600, id: "e1", label: "publish", laneId: "emit", start: 2300 },
    ],
  },
  play: async ({ canvas, userEvent }) => {
    activateLoad.mockClear();
    activateScore.mockClear();
    await expect(canvas.getAllByRole("button")).toHaveLength(2);
    const load = canvas.getByRole("button", { name: "Complete 0 → 600: load" });
    await userEvent.tab();
    await expect(load).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect(activateLoad).toHaveBeenCalledTimes(1);
    await userEvent.click(
      canvas.getByRole("button", { name: "Running 800 → 2200: score" }),
    );
    await expect(activateScore).toHaveBeenCalledTimes(1);
    await expect(activateLoad).toHaveBeenCalledTimes(1);
  },
  // Its play function changes the story on load: the visual diff would
  // capture it mid-play.
  tags: ["visual-skip"],
};

const minutes = (value: number): string =>
  `${Math.round(value / 60).toString()}m`;

const SEEK_PHASES: Omit<RunTimelinePhase, "onActivate">[] = [
  {
    end: 600,
    id: "load",
    label: "load",
    laneId: "ingest",
    start: 0,
    state: "complete",
  },
  {
    end: 2200,
    id: "score",
    label: "score",
    laneId: "rank",
    start: 800,
    state: "running",
  },
  {
    end: 1500,
    id: "filter",
    label: "filter",
    laneId: "rank",
    start: 1200,
    state: "failed",
  },
  {
    end: 3600,
    id: "publish",
    label: "publish",
    laneId: "emit",
    start: 2300,
    state: "queued",
  },
];

/** Activating a phase moves the playback cursor to that phase's start. */
function SeekingRunTimeline(): React.ReactElement {
  const [cursor, setCursor] = React.useState(1800);
  const phases = SEEK_PHASES.map((phase) => ({
    ...phase,
    onActivate: () => {
      setCursor(phase.start);
    },
  }));
  return (
    <RunTimeline
      cursor={cursor}
      end={3600}
      formatValue={minutes}
      lanes={[
        { id: "ingest", label: "Ingest" },
        { id: "rank", label: "Rank" },
        { id: "emit", label: "Emit" },
      ]}
      phases={phases}
      start={0}
    />
  );
}

/**
 * Seeks through a run: each phase pressed moves the playback cursor (the
 * line and its readout) to where that phase started.
 */
export const Demo: Story = {
  parameters: { demo: { durationMs: 6000 } },
  play: demoPlay(async (demo, { canvas, canvasElement }) => {
    const readout = canvasElement.querySelector(
      "[data-run-timeline-cursor-label]",
    );
    const line = canvasElement.querySelector("[data-run-timeline-cursor]");
    await expect(readout).toHaveTextContent(/^30m$/);
    await expect(line?.getAttribute("style")).toContain("left: 50%");
    await demo.click(
      canvas.getByRole("button", { name: "Failed 1200 → 1500: filter" }),
    );
    await expect(readout).toHaveTextContent(/^20m$/);
    await demo.click(
      canvas.getByRole("button", { name: "Queued 2300 → 3600: publish" }),
    );
    await expect(readout).toHaveTextContent(/^38m$/);
    await demo.click(
      canvas.getByRole("button", { name: "Complete 0 → 600: load" }),
    );
    await expect(readout).toHaveTextContent(/^0m$/);
    await expect(line?.getAttribute("style")).toContain("left: 0%");
  }),
  render: () => <SeekingRunTimeline />,
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
