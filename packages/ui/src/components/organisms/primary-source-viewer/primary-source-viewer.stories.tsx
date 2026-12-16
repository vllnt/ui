import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";

import {
  PrimarySourceAnnotation,
  PrimarySourceAnnotations,
  PrimarySourceContext,
  PrimarySourceMetadata,
  PrimarySourceQuestions,
  PrimarySourceRotate,
  PrimarySourceToolbar,
  PrimarySourceTranscription,
  PrimarySourceViewer,
  PrimarySourceZoomIn,
  PrimarySourceZoomOut,
} from "./primary-source-viewer";

const SOURCE = {
  alt: "Historical document scan",
  src: "https://placehold.co/800x500/0d1117/d0d0d0/png?text=Primary+Source",
  type: "image" as const,
};

const meta = {
  args: {
    origin: "England",
    period: "Medieval",
    source: SOURCE,
    title: "Magna Carta (1215)",
  },
  component: PrimarySourceViewer,
  title: "Educational/PrimarySourceViewer",
} satisfies Meta<typeof PrimarySourceViewer>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: (args) => (
    <PrimarySourceViewer {...args}>
      <PrimarySourceToolbar>
        <PrimarySourceZoomIn />
        <PrimarySourceZoomOut />
        <PrimarySourceRotate />
      </PrimarySourceToolbar>
      <PrimarySourceAnnotations>
        <PrimarySourceAnnotation
          category="Artifact"
          color="amber"
          id="seal"
          note="Royal seal of King John"
          region={{ height: 12, width: 28, x: 14, y: 60 }}
        />
        <PrimarySourceAnnotation
          category="Clause"
          color="blue"
          id="clause-39"
          note="Clause 39 — habeas corpus precursor"
          region={{ height: 10, width: 50, x: 30, y: 35 }}
        />
      </PrimarySourceAnnotations>
      <PrimarySourceTranscription>
        <p>
          John, by the grace of God, King of England, Lord of Ireland&hellip;
        </p>
        <p>
          No free man shall be seized, imprisoned, dispossessed, outlawed,
          exiled, or destroyed, except by the lawful judgment of his peers.
        </p>
      </PrimarySourceTranscription>
      <PrimarySourceContext>
        <PrimarySourceMetadata>
          <dt>Date</dt>
          <dd>June 15, 1215</dd>
          <dt>Location</dt>
          <dd>Runnymede, England</dd>
          <dt>Significance</dt>
          <dd>Foundation of constitutional law</dd>
        </PrimarySourceMetadata>
        <PrimarySourceQuestions>
          <p>1. What rights does this document establish?</p>
          <p>2. Why was it significant for its time?</p>
          <p>3. How does it influence modern constitutions?</p>
        </PrimarySourceQuestions>
      </PrimarySourceContext>
    </PrimarySourceViewer>
  ),
};

export const Minimal: Story = {
  args: { origin: undefined, period: undefined },
  render: (args) => (
    <PrimarySourceViewer {...args}>
      <PrimarySourceToolbar>
        <PrimarySourceZoomIn />
        <PrimarySourceZoomOut />
      </PrimarySourceToolbar>
    </PrimarySourceViewer>
  ),
};

export const NoTranscription: Story = {
  render: (args) => (
    <PrimarySourceViewer {...args}>
      <PrimarySourceToolbar>
        <PrimarySourceZoomIn />
        <PrimarySourceZoomOut />
        <PrimarySourceRotate />
      </PrimarySourceToolbar>
      <PrimarySourceAnnotations>
        <PrimarySourceAnnotation
          color="emerald"
          id="initial"
          note="Illuminated initial 'J'"
          region={{ height: 14, width: 12, x: 4, y: 8 }}
        />
      </PrimarySourceAnnotations>
    </PrimarySourceViewer>
  ),
};

/** A local scan, so the demo needs no network. */
const DEMO_SOURCE = {
  alt: "Charter scan",
  src: `data:image/svg+xml,${encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="560" height="360" viewBox="0 0 560 360"><rect width="560" height="360" fill="#efe4c8"/><g stroke="#8a7550" stroke-width="6" stroke-linecap="round">' +
      Array.from(
        { length: 9 },
        (_, row) =>
          `<line x1="40" y1="${(50 + row * 28).toString()}" x2="${(row % 3 === 2 ? 360 : 520).toString()}" y2="${(50 + row * 28).toString()}"/>`,
      ).join("") +
      '</g><circle cx="110" cy="310" r="30" fill="#9c2f2f"/></svg>',
  )}`,
  type: "image" as const,
};

/**
 * Zooms in twice, rotates the scan a quarter turn, then zooms out once. The
 * stage's transform follows each press.
 */
export const Demo: Story = {
  args: { source: DEMO_SOURCE },
  parameters: { demo: { durationMs: 7500 } },
  play: demoPlay(async (demo, { canvas, canvasElement }) => {
    const toolbar = canvas.getByRole("toolbar");
    const stage = canvasElement.querySelector("[data-zoom]");
    await expect(stage).toHaveAttribute("data-zoom", "1");
    await expect(stage).toHaveAttribute("data-rotation", "0");
    const zoomIn = within(toolbar).getByRole("button", { name: "Zoom in" });
    await demo.click(zoomIn);
    await expect(stage).toHaveAttribute("data-zoom", "1.25");
    await demo.click(zoomIn);
    await expect(stage).toHaveAttribute("data-zoom", "1.5625");
    await demo.click(within(toolbar).getByRole("button", { name: "Rotate" }));
    await expect(stage).toHaveAttribute("data-rotation", "90");
    await demo.wait(600);
    await demo.click(within(toolbar).getByRole("button", { name: "Zoom out" }));
    await expect(stage).toHaveAttribute("data-zoom", "1.25");
    await expect(stage?.firstElementChild?.getAttribute("style")).toContain(
      "rotate(90deg) scale(1.25)",
    );
  }),
  render: (args) => (
    <PrimarySourceViewer {...args}>
      <PrimarySourceToolbar aria-label="View">
        <PrimarySourceZoomIn />
        <PrimarySourceZoomOut />
        <PrimarySourceRotate />
      </PrimarySourceToolbar>
      <PrimarySourceAnnotations>
        <PrimarySourceAnnotation
          category="Artifact"
          color="amber"
          id="demo-seal"
          note="Royal seal of King John"
          region={{ height: 20, width: 14, x: 14, y: 78 }}
        />
      </PrimarySourceAnnotations>
      <PrimarySourceTranscription>
        <p>
          No free man shall be seized, imprisoned, dispossessed, outlawed,
          exiled, or destroyed, except by the lawful judgment of his peers.
        </p>
      </PrimarySourceTranscription>
    </PrimarySourceViewer>
  ),
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
