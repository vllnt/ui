import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, waitFor } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";
import { Button } from "../../atoms/button/button";

import {
  ChronoEvent,
  ChronologicalTimeline,
} from "./chronological-timeline";

const meta = {
  args: {
    title: "The Space Race",
  },
  component: ChronologicalTimeline,
  title: "Educational/ChronologicalTimeline",
} satisfies Meta<typeof ChronologicalTimeline>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: (args) => (
    <ChronologicalTimeline {...args}>
      <ChronoEvent
        date="October 4, 1957"
        id="sputnik"
        subtitle="First artificial satellite"
        title="Sputnik 1"
      >
        <p>
          The Soviet Union launched Sputnik 1, the first artificial satellite,
          igniting the space age.
        </p>
        <blockquote>That ball in the sky changed everything.</blockquote>
      </ChronoEvent>
      <ChronoEvent
        date="April 12, 1961"
        id="vostok"
        subtitle="First human in space"
        title="Vostok 1"
      >
        <p>
          Yuri Gagarin orbited Earth aboard Vostok 1 in 108 minutes,
          becoming the first human in space.
        </p>
      </ChronoEvent>
      <ChronoEvent
        date="July 20, 1969"
        featured
        id="apollo"
        subtitle="First crewed Moon landing"
        title="Apollo 11"
      >
        <p>
          Neil Armstrong and Buzz Aldrin became the first humans to walk on
          the Moon. The crew returned safely on July 24.
        </p>
      </ChronoEvent>
    </ChronologicalTimeline>
  ),
};

export const WithImageMedia: Story = {
  args: { title: "Visual Storytelling" },
  render: (args) => (
    <ChronologicalTimeline {...args}>
      <ChronoEvent
        date="1957"
        id="sputnik-img"
        media={{
          alt: "Replica of the Sputnik 1 satellite",
          caption: "Replica on display at the National Air and Space Museum",
          credit: "NASA",
          src: "https://placehold.co/640x360/0d1117/ffffff/png?text=Sputnik+1",
          type: "image",
        }}
        title="Sputnik 1"
      >
        <p>
          A polished metal sphere with four trailing antennas, and the
          beep-beep-beep heard around the world.
        </p>
      </ChronoEvent>
    </ChronologicalTimeline>
  ),
};

export const Compact: Story = {
  args: { title: "Compact" },
  render: (args) => (
    <ChronologicalTimeline {...args}>
      <ChronoEvent date="1957" id="a" title="Sputnik 1" />
      <ChronoEvent date="1961" id="b" title="Vostok 1" />
      <ChronoEvent date="1969" id="c" title="Apollo 11" />
    </ChronologicalTimeline>
  ),
};

export const Untitled: Story = {
  args: { title: undefined },
  render: (args) => (
    <ChronologicalTimeline {...args}>
      <ChronoEvent date="1957" id="a" title="Sputnik 1">
        <p>The space age began.</p>
      </ChronoEvent>
      <ChronoEvent date="1969" featured id="b" title="Apollo 11">
        <p>Crewed lunar landing.</p>
      </ChronoEvent>
    </ChronologicalTimeline>
  ),
};

/** Tab follows the events and updates progress as each event receives focus. */
export const FollowEventsByKeyboard: Story = {
  globals: { viewport: { isRotated: false, value: "mobile2" } },
  play: async ({ canvas, userEvent }) => {
    const progress = canvas.getByRole("progressbar", { name: "Timeline progress" });

    // Let the scroll observer select an event before testing the focus updates.
    await waitFor(() => expect(progress).not.toHaveAttribute("aria-valuenow", "0"));

    await userEvent.tab();
    await expect(canvas.getByRole("button", { name: "Sputnik 1 details" })).toHaveFocus();
    await expect(progress).toHaveAttribute("aria-valuenow", "50");

    await userEvent.tab();
    await expect(canvas.getByRole("button", { name: "Vostok 1 details" })).toHaveFocus();
    await expect(progress).toHaveAttribute("aria-valuenow", "100");
  },
  render: (args) => (
    <ChronologicalTimeline {...args}>
      <ChronoEvent date="1957" id="sputnik" title="Sputnik 1">
        <Button type="button">Sputnik 1 details</Button>
      </ChronoEvent>
      <ChronoEvent date="1961" id="vostok" title="Vostok 1">
        <Button type="button">Vostok 1 details</Button>
      </ChronoEvent>
    </ChronologicalTimeline>
  ),
  tags: ["visual-skip"],
};

function ChronologicalTimelineDemo() {
  const [featuredOnly, setFeaturedOnly] = useState(false);
  const [noteOpen, setNoteOpen] = useState(false);

  return (
    <div className="mx-auto grid max-w-2xl gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          aria-pressed={!featuredOnly}
          onClick={() => setFeaturedOnly(false)}
          size="sm"
          type="button"
          variant={featuredOnly ? "outline" : "default"}
        >
          All events
        </Button>
        <Button
          aria-pressed={featuredOnly}
          onClick={() => setFeaturedOnly(true)}
          size="sm"
          type="button"
          variant={featuredOnly ? "default" : "outline"}
        >
          Featured only
        </Button>
        <span className="text-xs text-muted-foreground" role="status">
          {featuredOnly ? "1 featured event" : "2 events"}
        </span>
      </div>
      <ChronologicalTimeline className="w-full">
        {featuredOnly ? null : (
          <ChronoEvent
            className="py-2"
            date="1957"
            id="demo-sputnik"
            title="Sputnik 1"
          >
            <p>First artificial satellite placed in Earth orbit.</p>
          </ChronoEvent>
        )}
        <ChronoEvent
          className="py-2"
          date="1969"
          featured
          id="demo-apollo"
          title="Apollo 11"
        >
          <p>First crewed lunar landing mission.</p>
          <div className="pt-1">
            <Button
              aria-expanded={noteOpen}
              onClick={() => setNoteOpen((open) => !open)}
              size="sm"
              type="button"
              variant="outline"
            >
              {noteOpen ? "Hide note" : "Show note"}
            </Button>
          </div>
          {noteOpen ? <p>Eagle landed at Tranquility Base.</p> : null}
        </ChronoEvent>
      </ChronologicalTimeline>
    </div>
  );
}

/** Filters to featured milestones and reveals an archival mission note. */
export const Demo: Story = {
  parameters: { demo: { durationMs: 4700 } },
  play: demoPlay(async (demo, { canvas }) => {
    const status = canvas.getByRole("status");
    await expect(status).toHaveTextContent("2 events");
    await demo.click(canvas.getByRole("button", { name: "Featured only" }));
    await expect(status).toHaveTextContent("1 featured event");
    await expect(
      canvas.queryByRole("heading", { name: "Sputnik 1" }),
    ).not.toBeInTheDocument();
    await demo.click(canvas.getByRole("button", { name: "Show note" }));
    await expect(
      canvas.getByText("Eagle landed at Tranquility Base."),
    ).toBeVisible();
  }),
  render: () => <ChronologicalTimelineDemo />,
  tags: ["demo", "visual-skip"],
};
