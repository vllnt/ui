// manual
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, waitFor } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";

import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "./carousel";

const slides = ["Design", "Build", "Ship", "Measure"];

const meta = {
  component: Carousel,
  parameters: {
    layout: "centered",
  },
  title: "Content/Carousel",
} satisfies Meta<typeof Carousel>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: (args) => (
    <Carousel aria-label="Release stages" className="mx-12 w-64" {...args}>
      <CarouselContent>
        {slides.map((slide, index) => (
          <CarouselItem aria-label={`${index + 1} of ${slides.length}`} key={slide}>
            <div className="flex aspect-square items-center justify-center rounded-lg border bg-card text-2xl font-semibold text-card-foreground">
              {slide}
            </div>
          </CarouselItem>
        ))}
      </CarouselContent>
      <CarouselPrevious />
      <CarouselNext />
    </Carousel>
  ),
};

/** Next twice, then back once: the second slide, Build, shows. */
export const Demo: Story = {
  parameters: { demo: { durationMs: 6000 } },
  play: demoPlay(async (demo, { canvas }) => {
    const next = canvas.getByRole("button", { name: "Next slide" });
    const previous = canvas.getByRole("button", { name: "Previous slide" });
    await demo.click(next);
    await demo.click(next);
    await demo.click(previous);
    const build = canvas.getByRole("group", { name: "2 of 4" });
    const viewport = build.closest('[data-slot="carousel-content"]')?.parentElement;
    await waitFor(() => {
      const left = viewport?.getBoundingClientRect().left ?? Number.NaN;
      expect(Math.abs(build.getBoundingClientRect().left - left)).toBeLessThan(2);
    });
    await expect(previous).not.toHaveAttribute("aria-disabled");
  }),
  render: Default.render,
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
