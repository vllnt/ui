import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, waitFor, within } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";

import { isStoryGate } from "../../../../.storybook/motion-play";
import { pressStoryKey } from "../../../../.storybook/story-keyboard";
import type {} from "../../../../.storybook/vitest-gate-commands";
import { Button } from "../button/button";

import { RightDock } from "./right-dock";

const meta = {
  component: RightDock,
  render: () => (
    <div className="h-[420px] w-[320px]">
      <RightDock
        footer={<div className="text-xs text-muted-foreground">Context stays secondary to the viewport.</div>}
        header={<div className="text-xs text-muted-foreground">Contextual panels and detail inspectors.</div>}
        title="Context Dock"
      >
        <div className="space-y-3">
          <div className="rounded-2xl border border-border/60 bg-muted/40 p-3">Selected object summary</div>
          <div className="rounded-2xl border border-border/60 bg-muted/40 p-3">Recent run activity</div>
        </div>
      </RightDock>
    </div>
  ),
  title: "Layout/RightDock",
} satisfies Meta<typeof RightDock>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/**
 * A dock whose body overflows with static text and nothing focusable. The
 * scroll area is a named, focusable region, so keyboard users can still
 * reach and scroll it.
 */
export const StaticOverflow: Story = {
  render: () => (
    <div className="h-[320px] w-[320px]">
      <RightDock title="Run notes">
        <div className="space-y-3 text-sm text-muted-foreground">
          {Array.from({ length: 12 }, (_, index) => (
            <p key={index}>Step {index + 1} finished without warnings.</p>
          ))}
        </div>
      </RightDock>
    </div>
  ),
};

function SelectedObjectDock() {
  const [pinned, setPinned] = useState(false);
  return (
    <div className="h-64 w-80">
      <RightDock
        header={<Button variant="outline">Previous control</Button>}
        labels={{ region: "Selected object details" }}
        title="Object inspector"
      >
        <div className="space-y-3">
          <h2 className="text-sm font-semibold">Checkout service</h2>
          <Button
            aria-pressed={pinned}
            onClick={() => setPinned(!pinned)}
            variant="outline"
          >
            Pin object
          </Button>
          <ul className="space-y-3 text-sm text-muted-foreground">
            <li>Owner is the payments team.</li>
            <li>Runs in the staging environment.</li>
            <li>Processes checkout requests.</li>
            <li>Uses the standard retry policy.</li>
            <li>Has no active alerts.</li>
            <li>Was last deployed on Monday.</li>
          </ul>
        </div>
      </RightDock>
    </div>
  );
}

export const SelectedObjectActions: Story = {
  play: async ({ canvas, userEvent }) => {
    const previous = canvas.getByRole("button", {
      name: "Previous control",
    });
    const details = canvas.getByRole("region", {
      name: "Selected object details",
    });
    const pin = within(details).getByRole("button", {
      name: "Pin object",
      pressed: false,
    });
    await expect(
      within(details).getByRole("heading", { name: "Checkout service" }),
    ).toBeVisible();
    await expect(details.scrollHeight).toBeGreaterThan(details.clientHeight);
    await expect(details.scrollTop).toBe(0);
    previous.focus();
    await expect(previous).toHaveFocus();
    await pressStoryKey(userEvent, "Tab");
    await expect(details).toHaveFocus();

    if (isStoryGate()) {
      const { commands } = await import("vitest/browser");
      await commands.gatePress("End");
      await waitFor(() => expect(details.scrollTop).toBeGreaterThan(0));
      await expect(details).toHaveFocus();
    }

    await pressStoryKey(userEvent, "Tab");
    await expect(pin).toHaveFocus();
    await pressStoryKey(userEvent, "Enter");
    await expect(pin).toHaveAttribute("aria-pressed", "true");
    await pressStoryKey(userEvent, "Space");
    await expect(pin).toHaveAttribute("aria-pressed", "false");
  },
  render: () => <SelectedObjectDock />,
  // The play function scrolls the region and toggles the pin after render.
  tags: ["visual-skip"],
};

function PinInspector() {
  const [pinned, setPinned] = useState(false);
  return (
    <RightDock
      className="h-56 w-72"
      footer={<p role="status">{pinned ? "Overview pinned" : "Overview unpinned"}</p>}
      title="Page inspector"
    >
      <div className="grid justify-items-start gap-3">
        <h2 className="text-sm font-medium">Overview</h2>
        <Button aria-pressed={pinned} onClick={() => setPinned(!pinned)} variant="outline">
          Pin overview
        </Button>
      </div>
    </RightDock>
  );
}

export const Demo: Story = {
  parameters: { demo: { durationMs: 3700 } },
  play: demoPlay(async (demo, { canvas }) => {
    const pin = canvas.getByRole("button", { name: "Pin overview", pressed: false });
    await demo.click(pin);
    await expect(pin).toHaveAttribute("aria-pressed", "true");
    await expect(canvas.getByRole("status")).toHaveTextContent("Overview pinned");
  }),
  render: () => <PinInspector />,
  tags: ["demo", "visual-skip"],
};
