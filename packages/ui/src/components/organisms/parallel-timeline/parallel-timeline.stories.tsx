/// <reference types="vite/client" />

import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, waitFor } from "storybook/test";

import type {} from "../../../../.storybook/vitest-gate-commands";

import {
  ParallelTimeline,
  type ParallelTimelineTrack,
} from "./parallel-timeline";

const TRACKS: ParallelTimelineTrack[] = [
  {
    color: "red",
    events: [
      { id: "augustus", title: "Augustus becomes Emperor", year: -27 },
      { id: "trajan", title: "Trajan's peak", year: 117 },
      { id: "fall", title: "Fall of Western Rome", year: 476 },
    ],
    id: "rome",
    name: "Rome",
    region: "Mediterranean",
  },
  {
    color: "amber",
    events: [
      { id: "qin", title: "Qin unifies China", year: -221 },
      { id: "han-start", title: "Han dynasty begins", year: -202 },
      { id: "han-end", title: "End of Han", year: 220 },
    ],
    id: "china",
    name: "China",
    region: "East Asia",
  },
  {
    color: "emerald",
    events: [
      { id: "maurya", title: "Maurya Empire founded", year: -322 },
      { id: "ashoka", title: "Ashoka the Great", year: -250 },
      { id: "gupta", title: "Gupta Empire begins", year: 320 },
    ],
    id: "india",
    name: "India",
    region: "South Asia",
  },
];

const meta = {
  args: {
    endYear: 500,
    startYear: -500,
    tracks: TRACKS,
  },
  component: ParallelTimeline,
  title: "Educational/ParallelTimeline",
} satisfies Meta<typeof ParallelTimeline>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WithEra: Story = {
  args: {
    eras: [
      {
        color: "neutral",
        end: 500,
        id: "antiquity",
        name: "Antiquity",
        start: -500,
      },
    ],
  },
};

export const TwoTracks: Story = { args: { tracks: TRACKS.slice(0, 2) } };
export const TightWindow: Story = { args: { endYear: 500, startYear: -300 } };

export const ScrollWithKeyboard: Story = {
  globals: { viewport: { isRotated: false, value: "mobile2" } },
  play: async ({ canvas }) => {
    // The story gate can send trusted keys that trigger native scrolling.
    if (import.meta.env.MODE !== "test") return;

    const { commands } = await import("vitest/browser");
    const timeline = canvas.getByRole("region", { name: "Parallel timeline" });
    const originalMotion = matchMedia("(prefers-reduced-motion: reduce)")
      .matches
      ? "reduce"
      : "no-preference";
    await expect(window.innerWidth).toBe(414);
    await expect(window.innerHeight).toBe(896);
    await expect(timeline.scrollWidth).toBeGreaterThan(timeline.clientWidth);
    await expect(timeline.scrollLeft).toBe(0);
    await expect(timeline).not.toHaveFocus();

    let keyboardScrollEnded = false;
    const onScrollEnd = (): void => {
      keyboardScrollEnded = timeline.scrollLeft > 0;
    };
    timeline.addEventListener("scrollend", onScrollEnd);

    try {
      await commands.gatePress("Tab");
      await expect(timeline).toHaveFocus();
      for (const motion of ["reduce", "no-preference"] as const) {
        await commands.gateSetReducedMotion(motion);
        await expect(
          matchMedia(`(prefers-reduced-motion: ${motion})`).matches,
        ).toBe(true);
        await expect(timeline.scrollLeft, `Before ArrowRight with ${motion}`).toBe(
          0,
        );
        keyboardScrollEnded = false;
        await commands.gatePress("ArrowRight");
        await waitFor(() => {
          expect(
            timeline.scrollLeft,
            `ArrowRight with ${motion}`,
          ).toBeGreaterThan(0);
          expect(keyboardScrollEnded, "Keyboard scrolling ended").toBe(true);
        });
        await expect(timeline).toHaveFocus();
        timeline.scrollTo({ behavior: "instant", left: 0 });
      }
    } finally {
      timeline.removeEventListener("scrollend", onScrollEnd);
      timeline.blur();
      timeline.scrollTo({ behavior: "instant", left: 0 });
      await commands.gateSetReducedMotion(originalMotion);
    }
  },
  tags: ["visual-skip"],
};
