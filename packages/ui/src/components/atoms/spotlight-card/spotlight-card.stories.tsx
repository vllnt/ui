import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, waitFor } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";
import { withWrapper } from "../../../../.storybook/decorators";

import { SpotlightCard } from "./spotlight-card";

const meta = {
  args: {
    children: "Move your pointer across me",
  },
  component: SpotlightCard,
  decorators: [withWrapper("w-80 p-12")],
  title: "Effects/SpotlightCard",
} satisfies Meta<typeof SpotlightCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/**
 * Moves the pointer onto the card: the spotlight shows, centred where the
 * pointer is. Leaving the card hides it again.
 */
export const PointerSpotlight: Story = {
  play: async ({ canvas, userEvent }) => {
    const content = canvas.getByText("Move your pointer across me");
    const card = content.parentElement;
    const spotlight = card?.querySelector<HTMLElement>('[aria-hidden="true"]');
    if (!card || !spotlight) throw new Error("SpotlightCard parts missing");
    await expect(spotlight.style.opacity).toBe("0");
    const { left, top } = card.getBoundingClientRect();
    await userEvent.pointer({
      coords: { clientX: left + 40, clientY: top + 30 },
      target: card,
    });
    // The spotlight is drawn on the next animation frame.
    await new Promise(requestAnimationFrame);
    await expect(spotlight.style.opacity).toBe("1");
    await expect(spotlight.style.background).toContain("at 40px 30px");
    await userEvent.unhover(card);
    await expect(spotlight.style.opacity).toBe("0");
    await expect(spotlight.style.background).toBe("");
  },
  // Its play function changes the story on load: the visual diff would
  // capture it mid-play.
  tags: ["visual-skip"],
};

export const Demo: Story = {
  parameters: { demo: { durationMs: 4700 } },
  play: demoPlay(async (demo, { canvas }) => {
    const light = canvas
      .getByTestId("spotlight")
      .querySelector<HTMLElement>('[aria-hidden="true"]');
    await demo.hover(canvas.getByText("Night sky"));
    await waitFor(() => expect(light?.style.opacity).toBe("1"));
    const firstPosition = light?.style.background;
    await demo.hover(canvas.getByText("Star charts"));
    await waitFor(() => {
      expect(light?.style.opacity).toBe("1");
      expect(light?.style.background).not.toBe(firstPosition);
    });
  }),
  render: () => (
    <SpotlightCard data-testid="spotlight">
      <div className="grid gap-8">
        <strong>Night sky</strong>
        <span className="justify-self-end text-sm text-muted-foreground">
          Star charts
        </span>
      </div>
    </SpotlightCard>
  ),
  tags: ["demo", "visual-skip"],
};
