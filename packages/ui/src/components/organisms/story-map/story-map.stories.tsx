import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, waitFor } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";
import { Button } from "../../atoms/button/button";

import {
  type GeoPosition,
  StoryMap,
  StoryMapChapter,
  type StoryMapColor,
} from "./story-map";

const meta = {
  component: StoryMap,
  title: "Educational/StoryMap",
} satisfies Meta<typeof StoryMap>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: () => (
    <StoryMap>
      <StoryMapChapter
        center={[12.49, 41.89]}
        color="red"
        id="rome"
        subtitle="476 AD"
        title="The Fall of Rome"
        zoom={3}
      >
        <p>
          In 476 AD, the last Western Roman Emperor was deposed by the
          Germanic king Odoacer, conventionally marking the end of the
          Western Roman Empire.
        </p>
      </StoryMapChapter>
      <StoryMapChapter
        center={[28.98, 41.01]}
        color="purple"
        id="constantinople"
        subtitle="476 – 1453"
        title="Constantinople Endures"
        zoom={3}
      >
        <p>
          While Rome fell, Constantinople thrived as the capital of the
          Byzantine Empire for nearly a thousand more years, preserving
          much of Greek and Roman knowledge through the early Middle Ages.
        </p>
      </StoryMapChapter>
      <StoryMapChapter
        center={[36.2, 36.15]}
        color="amber"
        id="crusades"
        subtitle="1096 – 1291"
        title="The Crusades"
        zoom={3}
      >
        <p>
          Between 1096 and 1291, a series of religious wars launched by
          Western European Christians sought to recapture Jerusalem and
          other holy lands from Muslim rule.
        </p>
      </StoryMapChapter>
    </StoryMap>
  ),
};

export const WithMedia: Story = {
  render: () => (
    <StoryMap>
      <StoryMapChapter
        center={[2.35, 48.85]}
        id="paris"
        media={{
          alt: "Paris from above",
          caption: "Paris, France",
          src: "https://placehold.co/640x360/0d1117/d0d0d0/png?text=Paris",
          type: "image",
        }}
        title="Paris"
        zoom={4}
      >
        <p>The Eiffel Tower opened to the public on May 6, 1889.</p>
      </StoryMapChapter>
      <StoryMapChapter
        center={[-0.13, 51.5]}
        id="london"
        media={{
          alt: "London from above",
          caption: "London, England",
          src: "https://placehold.co/640x360/0d1117/d0d0d0/png?text=London",
          type: "image",
        }}
        title="London"
        zoom={4}
      >
        <p>Big Ben rang out for the first time on May 31, 1859.</p>
      </StoryMapChapter>
    </StoryMap>
  ),
};

export const SingleChapter: Story = {
  render: () => (
    <StoryMap>
      <StoryMapChapter center={[2.35, 48.85]} id="paris" title="Paris" zoom={4}>
        <p>The Eiffel Tower opened to the public on May 6, 1889.</p>
      </StoryMapChapter>
    </StoryMap>
  ),
};

/** Story progress tracks the active chapter as the reader scrolls. */
export const FollowChaptersOnScroll: Story = {
  globals: { viewport: { isRotated: false, value: "mobile2" } },
  play: async ({ canvas }) => {
    const progress = canvas.getByRole("progressbar", { name: "Story progress" });
    const middle = canvas.getByRole("heading", { name: "Constantinople Endures" });
    const last = canvas.getByRole("heading", { name: "The Crusades" });

    try {
      await waitFor(() => expect(progress).toHaveAttribute("aria-valuenow", "33"));
      middle.scrollIntoView({ behavior: "instant", block: "center" });
      await waitFor(() => expect(progress).toHaveAttribute("aria-valuenow", "67"));
      last.scrollIntoView({ behavior: "instant", block: "center" });
      await waitFor(() => expect(progress).toHaveAttribute("aria-valuenow", "100"));
    } finally {
      window.scrollTo({ behavior: "instant", top: 0 });
    }
  },
  render: Default.render,
  tags: ["visual-skip"],
};

type DemoChapter = {
  center: GeoPosition;
  color: StoryMapColor;
  id: string;
  label: string;
  subtitle: string;
  summary: string;
  title: string;
  zoom: number;
};

const DEMO_CHAPTERS: readonly DemoChapter[] = [
  {
    center: [12.49, 41.89],
    color: "red",
    id: "demo-rome",
    label: "Rome",
    subtitle: "476 CE",
    summary: "Odoacer deposed the last Western Roman Emperor in Ravenna.",
    title: "The Fall of Rome",
    zoom: 3,
  },
  {
    center: [28.98, 41.01],
    color: "purple",
    id: "demo-constantinople",
    label: "Constantinople",
    subtitle: "476 – 1453",
    summary: "The Eastern capital endured for nearly a millennium.",
    title: "Constantinople Endures",
    zoom: 4,
  },
  {
    center: [36.2, 36.15],
    color: "amber",
    id: "demo-crusades",
    label: "Levant",
    subtitle: "1096 – 1291",
    summary: "Expeditions linked Western Europe and the eastern Mediterranean.",
    title: "The Crusades",
    zoom: 4,
  },
];

function StoryMapDemo() {
  const [activeId, setActiveId] = useState(DEMO_CHAPTERS[0]!.id);
  const activeChapter =
    DEMO_CHAPTERS.find((chapter) => chapter.id === activeId) ??
    DEMO_CHAPTERS[0]!;

  return (
    <div className="mx-auto grid max-w-2xl gap-3">
      <div className="flex flex-wrap items-center gap-2">
        {DEMO_CHAPTERS.map((chapter) => (
          <Button
            aria-pressed={chapter.id === activeId}
            key={chapter.id}
            onClick={() => setActiveId(chapter.id)}
            size="sm"
            type="button"
            variant={chapter.id === activeId ? "default" : "outline"}
          >
            {chapter.label}
          </Button>
        ))}
        <span className="text-xs text-muted-foreground" role="status">
          {`${activeChapter.label} · ${activeChapter.subtitle}`}
        </span>
      </div>
      <StoryMap className="[&_[data-story-map-stage-mobile]]:aspect-auto [&_[data-story-map-stage-mobile]]:h-[120px] [&_[data-story-map-stage]]:h-[270px]">
        {DEMO_CHAPTERS.map((chapter) => (
          <StoryMapChapter
            center={chapter.center}
            className={
              chapter.id === activeId
                ? "min-h-[180px] py-4 md:min-h-[270px]"
                : "hidden"
            }
            color={chapter.color}
            id={chapter.id}
            key={`${chapter.id}-${chapter.id === activeId ? "active" : "idle"}`}
            subtitle={chapter.subtitle}
            title={chapter.title}
            zoom={chapter.zoom}
          >
            <p>{chapter.summary}</p>
          </StoryMapChapter>
        ))}
      </StoryMap>
    </div>
  );
}

/** Switches chapters so the map zooms to each site and updates progress. */
export const Demo: Story = {
  parameters: { demo: { durationMs: 4700 } },
  play: demoPlay(async (demo, { canvas }) => {
    const progress = canvas.getByRole("progressbar", { name: "Story progress" });
    const status = canvas.getByRole("status");
    await waitFor(() => expect(progress).toHaveAttribute("aria-valuenow", "33"));
    await demo.click(canvas.getByRole("button", { name: "Constantinople" }));
    await expect(
      canvas.getByRole("heading", { name: "Constantinople Endures" }),
    ).toBeVisible();
    await waitFor(() => expect(progress).toHaveAttribute("aria-valuenow", "67"));
    await demo.click(canvas.getByRole("button", { name: "Levant" }));
    await expect(
      canvas.getByRole("heading", { name: "The Crusades" }),
    ).toBeVisible();
    await waitFor(() =>
      expect(progress).toHaveAttribute("aria-valuenow", "100"),
    );
    await expect(status).toHaveTextContent("Levant · 1096 – 1291");
  }),
  render: () => <StoryMapDemo />,
  tags: ["demo", "visual-skip"],
};
