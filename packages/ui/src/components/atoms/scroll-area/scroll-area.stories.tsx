import type { Meta, StoryObj } from "@storybook/react-vite";
import { useRef } from "react";
import { expect, waitFor } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";

import { isStoryGate } from "../../../../.storybook/motion-play";
import type {} from "../../../../.storybook/vitest-gate-commands";

import { Button } from "../button/button";

import { ScrollArea } from "./scroll-area";

const meta = {
  args: {
    children: "ScrollArea",
  },
  component: ScrollArea,
  title: "Utility/ScrollArea",
} satisfies Meta<typeof ScrollArea>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** The overflowing viewport takes focus and End scrolls it to the bottom. */
export const ScrollWithKeyboard: Story = {
  globals: { viewport: { isRotated: false, value: "mobile2" } },
  play: async ({ canvas, userEvent }) => {
    const viewport = canvas.getByRole("region", { name: "Scrollable content" });
    // The SDK measures overflow on resize. Wait for the viewport to join
    // the tab order before sending the keystroke.
    await waitFor(() => expect(viewport).toHaveAttribute("tabindex", "0"));
    await userEvent.tab();
    await expect(viewport).toHaveFocus();
    await expect(viewport.scrollTop).toBe(0);

    const maxScroll = viewport.scrollHeight - viewport.clientHeight;
    await expect(maxScroll).toBeGreaterThan(0);
    if (isStoryGate()) {
      const { commands } = await import("vitest/browser");
      await commands.gatePress("End");
    } else {
      viewport.scrollTo({ top: maxScroll });
    }
    await waitFor(() => expect(viewport.scrollTop).toBe(maxScroll));
  },
  render: ({ children, ...args }) => (
    <ScrollArea {...args} aria-label="Scrollable content" className="h-48">
      <div className="min-h-96">{children}</div>
      <p>End of the scroll area</p>
    </ScrollArea>
  ),
  tags: ["visual-skip"],
};

const buildSteps = [
  "Build queued",
  "Reading configuration",
  "Collecting assets",
  "Checking types",
  "Bundling modules",
  "Writing output",
];

function BuildLog() {
  const latest = useRef<HTMLLIElement>(null);
  return (
    <div className="grid w-64 gap-3">
      <Button
        className="w-fit"
        onClick={() => latest.current?.scrollIntoView({ block: "nearest" })}
        variant="outline"
      >
        Jump to latest
      </Button>
      <ScrollArea aria-label="Build log" className="h-32 rounded-md border">
        <ol className="space-y-3 p-3 text-sm">
          {buildSteps.map((entry) => (
            <li key={entry}>{entry}</li>
          ))}
          <li ref={latest}>Build complete</li>
        </ol>
      </ScrollArea>
    </div>
  );
}

export const Demo: Story = {
  parameters: { demo: { durationMs: 3800 } },
  play: demoPlay(async (demo, { canvas }) => {
    const viewport = canvas.getByRole("region", { name: "Build log" });
    const latest = canvas.getByText("Build complete");
    const bottom = () => viewport.getBoundingClientRect().bottom;
    await expect(latest.getBoundingClientRect().top).toBeGreaterThan(bottom());
    await demo.click(canvas.getByRole("button", { name: "Jump to latest" }));
    await waitFor(() =>
      expect(latest.getBoundingClientRect().bottom).toBeLessThanOrEqual(bottom()),
    );
    await expect(viewport.scrollTop).toBeGreaterThan(0);
  }),
  render: () => <BuildLog />,
  tags: ["demo", "visual-skip"],
};
