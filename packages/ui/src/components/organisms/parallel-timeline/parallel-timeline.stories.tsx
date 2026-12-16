import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, waitFor } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";
import {
  isStoryGate,
  playWithMotionPreferences,
} from "../../../../.storybook/motion-play";
import type {} from "../../../../.storybook/vitest-gate-commands";
import { Button } from "../../atoms/button/button";

import {
  ParallelTimeline,
  type ParallelTimelineEra,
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
  parameters: { storyGate: { motion: "both" } },
  play: playWithMotionPreferences(async ({ canvas }) => {
    // The story gate can send trusted keys that trigger native scrolling.
    if (!isStoryGate()) return;

    const { commands } = await import("vitest/browser");
    const timeline = canvas.getByRole("region", { name: "Parallel timeline" });
    const motion = matchMedia("(prefers-reduced-motion: reduce)").matches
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
      await expect(timeline.scrollLeft).toBe(0);

      await commands.gatePress("ArrowRight");
      await waitFor(() => {
        expect(
          timeline.scrollLeft,
          `ArrowRight with ${motion}`,
        ).toBeGreaterThan(0);
        expect(keyboardScrollEnded, "Keyboard scrolling ended").toBe(true);
      });
      await expect(timeline).toHaveFocus();
    } finally {
      timeline.removeEventListener("scrollend", onScrollEnd);
      timeline.blur();
      timeline.scrollTo({ behavior: "instant", left: 0 });
    }
  }),
  tags: ["visual-skip"],
};

const COMMON_ERA: ParallelTimelineEra[] = [
  { color: "amber", end: 500, id: "common-era", name: "Common Era", start: 1 },
];

function ParallelTimelineDemo() {
  const [commonEra, setCommonEra] = useState(false);
  const [includeIndia, setIncludeIndia] = useState(false);

  const visibleTracks = includeIndia ? TRACKS : TRACKS.slice(0, 2);
  const spanLabel = commonEra ? "1 CE – 500 CE" : "500 BCE – 500 CE";

  return (
    <div className="mx-auto grid max-w-2xl gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          aria-pressed={commonEra}
          onClick={() => setCommonEra((value) => !value)}
          size="sm"
          type="button"
          variant={commonEra ? "default" : "outline"}
        >
          Common Era
        </Button>
        <Button
          aria-pressed={includeIndia}
          onClick={() => setIncludeIndia((value) => !value)}
          size="sm"
          type="button"
          variant={includeIndia ? "default" : "outline"}
        >
          Compare India
        </Button>
        <span className="text-xs text-muted-foreground" role="status">
          {`${visibleTracks.length.toString()} tracks · ${spanLabel}`}
        </span>
      </div>
      <ParallelTimeline
        endYear={500}
        eras={commonEra ? COMMON_ERA : []}
        startYear={commonEra ? 1 : -500}
        tickCount={5}
        tracks={visibleTracks}
      />
    </div>
  );
}

/** Narrows the timeline window to the Common Era and adds a third track. */
export const Demo: Story = {
  parameters: { demo: { durationMs: 4700 } },
  play: demoPlay(async (demo, { canvas }) => {
    const status = canvas.getByRole("status");
    await expect(status).toHaveTextContent("2 tracks · 500 BCE – 500 CE");
    await demo.click(canvas.getByRole("button", { name: "Common Era" }));
    await expect(
      canvas.queryByText("Qin unifies China"),
    ).not.toBeInTheDocument();
    await expect(status).toHaveTextContent("2 tracks · 1 CE – 500 CE");
    await demo.click(canvas.getByRole("button", { name: "Compare India" }));
    await expect(canvas.getByText("Gupta Empire begins")).toBeVisible();
    await expect(status).toHaveTextContent("3 tracks · 1 CE – 500 CE");
  }),
  render: () => <ParallelTimelineDemo />,
  tags: ["demo", "visual-skip"],
};
