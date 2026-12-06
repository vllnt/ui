import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import * as React from "react";

import { withWrapper } from "../../../../.storybook/decorators";
import { demoPlay } from "../../../../.storybook/demo";

import { type WorldCrumb, WorldBreadcrumbs } from "./world-breadcrumbs";

const noop = (): void => undefined;

const meta = {
  args: {
    crumbs: [
      { id: "world", kind: "world", label: "Production" },
      { id: "group", kind: "group", label: "Ingest cluster" },
      { id: "run", kind: "run", label: "research-2025" },
      { id: "task", kind: "task", label: "score" },
    ],
    onSelect: noop,
  },
  component: WorldBreadcrumbs,
  decorators: [withWrapper("bg-muted/30 p-4")],
  title: "Canvas/WorldBreadcrumbs",
} satisfies Meta<typeof WorldBreadcrumbs>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Shallow: Story = {
  args: {
    crumbs: [
      { id: "world", kind: "world", label: "Production" },
      { id: "run", kind: "run", label: "research-2025" },
    ],
  },
};

export const Empty: Story = { args: { crumbs: [] } };
export const ReadOnly: Story = { args: { onSelect: undefined } };

const RUN_CRUMB: WorldCrumb = { id: "run", kind: "run", label: "research-2025" };

const FULL_TRAIL: WorldCrumb[] = [
  { id: "world", kind: "world", label: "Production" },
  { id: "group", kind: "group", label: "Ingest cluster" },
  RUN_CRUMB,
  { id: "task", kind: "task", label: "score" },
];

function TrailNavigator() {
  const [crumbs, setCrumbs] = React.useState(FULL_TRAIL);
  return (
    <div className="flex flex-col items-start gap-3">
      <WorldBreadcrumbs
        crumbs={crumbs}
        onSelect={(id) => {
          setCrumbs((previous) =>
            previous.slice(0, previous.findIndex((crumb) => crumb.id === id) + 1),
          );
        }}
      />
      <button
        className="rounded-md border px-2 py-1 text-xs hover:bg-accent"
        onClick={() => {
          setCrumbs((previous) =>
            previous.some((crumb) => crumb.id === RUN_CRUMB.id)
              ? previous
              : [...previous, RUN_CRUMB],
          );
        }}
        type="button"
      >
        Open research-2025
      </button>
    </div>
  );
}

/**
 * Climbs back up to the Ingest cluster, then drills into the research run
 * again. It ends on Production / Ingest cluster / research-2025.
 */
export const Demo: Story = {
  parameters: { demo: { durationMs: 5000 } },
  play: demoPlay(async (demo, { canvas }) => {
    await demo.click(canvas.getByRole("button", { name: "Ingest cluster" }));
    await expect(canvas.queryByText("research-2025")).toBeNull();
    await expect(canvas.queryByRole("button", { name: "Ingest cluster" })).toBeNull();
    await demo.click(canvas.getByRole("button", { name: "Open research-2025" }));
    await expect(canvas.getByRole("button", { name: "Ingest cluster" })).toBeVisible();
    await expect(canvas.getByText("research-2025")).toBeVisible();
    await expect(canvas.queryByText("score")).toBeNull();
  }),
  render: () => <TrailNavigator />,
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
