import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";
import { Button } from "../../atoms/button/button";

import { TickerTape } from "./ticker-tape";

const sampleItems = [
  { change: 1.42, price: 182.33, symbol: "AAPL", volume: "Vol 32M" },
  { change: -0.64, price: 431.8, symbol: "MSFT", volume: "Vol 18M" },
  { change: 3.08, price: 512.9, symbol: "NVDA", volume: "Vol 44M" },
  { change: -1.18, price: 287.12, symbol: "TSLA", volume: "Vol 51M" },
  { change: 0.54, price: 171.4, symbol: "AMD", volume: "Vol 27M" },
];

const meta = {
  args: {
    items: sampleItems,
  },
  component: TickerTape,
  title: "Data/TickerTape",
} satisfies Meta<typeof TickerTape>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Fast: Story = { args: { speedSeconds: 18 } };

/**
 * Under reduced motion (the story gate's setting) the track does not move and
 * the pause button is not shown. Otherwise the button pauses the scroll and
 * reads "Play", and a second press resumes it.
 */
export const PauseAndPlay: Story = {
  play: async ({ canvas, canvasElement, userEvent }) => {
    const track = canvasElement.querySelector<HTMLElement>(
      "[data-ticker-tape-track]",
    );
    await expect(track).not.toBeNull();
    const trackStyle = () => (track ? getComputedStyle(track) : undefined);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      await expect(trackStyle()?.animationName).toBe("none");
      await expect(canvas.queryByRole("button")).toBeNull();
      return;
    }
    await userEvent.click(canvas.getByRole("button", { name: "Pause" }));
    await expect(trackStyle()?.animationPlayState).toBe("paused");
    await userEvent.click(canvas.getByRole("button", { name: "Play" }));
    await expect(canvas.getByRole("button", { name: "Pause" })).toHaveFocus();
    await expect(trackStyle()?.animationPlayState).toBe("running");
  },
  // Its play function changes the story on load: the visual diff would
  // capture it mid-play.
  tags: ["visual-skip"],
};

function TickerTapeDemo() {
  const [gainersOnly, setGainersOnly] = useState(false);
  const visibleItems = gainersOnly
    ? sampleItems.filter((item) => item.change > 0)
    : sampleItems;

  return (
    <div className="mx-auto grid max-w-2xl gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          aria-pressed={!gainersOnly}
          onClick={() => setGainersOnly(false)}
          size="sm"
          type="button"
          variant={gainersOnly ? "outline" : "default"}
        >
          All tickers
        </Button>
        <Button
          aria-pressed={gainersOnly}
          onClick={() => setGainersOnly(true)}
          size="sm"
          type="button"
          variant={gainersOnly ? "default" : "outline"}
        >
          Gainers only
        </Button>
      </div>
      <TickerTape items={visibleItems} />
      <p className="text-sm text-muted-foreground" role="status">
        {gainersOnly
          ? `Showing ${visibleItems.length.toString()} gainers`
          : `Showing ${visibleItems.length.toString()} tickers`}
      </p>
    </div>
  );
}

/** Filters the live ticker feed down to positive movers. */
export const Demo: Story = {
  parameters: { demo: { durationMs: 3700 } },
  play: demoPlay(async (demo, { canvas }) => {
    const status = canvas.getByRole("status");
    await expect(status).toHaveTextContent("Showing 5 tickers");
    await demo.click(canvas.getByRole("button", { name: "Gainers only" }));
    await expect(status).toHaveTextContent("Showing 3 gainers");
    await expect(canvas.queryByText("MSFT")).not.toBeInTheDocument();
  }),
  render: () => <TickerTapeDemo />,
  tags: ["demo", "visual-skip"],
};
