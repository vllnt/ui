// manual
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";

import { Input } from "../input/input";
import { Label } from "../label/label";
import { Popover, PopoverContent, PopoverTrigger } from "./popover";

const meta = {
  args: {
    children: (
      <>
        <PopoverTrigger className="rounded-md border px-4 py-2 text-sm hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          Dimensions
        </PopoverTrigger>
        <PopoverContent aria-labelledby="popover-dimensions-title">
          <div className="grid gap-3">
            <p className="text-sm font-semibold" id="popover-dimensions-title">
              Dimensions
            </p>
            <div className="grid grid-cols-3 items-center gap-2">
              <Label htmlFor="popover-width">Width</Label>
              <Input className="col-span-2 h-8" defaultValue="100%" id="popover-width" />
            </div>
            <div className="grid grid-cols-3 items-center gap-2">
              <Label htmlFor="popover-height">Height</Label>
              <Input className="col-span-2 h-8" defaultValue="25px" id="popover-height" />
            </div>
          </div>
        </PopoverContent>
      </>
    ),
  },
  component: Popover,
  parameters: {
    layout: "centered",
  },
  title: "Overlay/Popover",
} satisfies Meta<typeof Popover>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** The panel's outline and shadows: a focus ring changes them. */
function focusLook(element: Element): string {
  const style = getComputedStyle(element);
  return `${style.outlineStyle} ${style.outlineWidth} ${style.outlineColor} | ${style.boxShadow}`;
}

/**
 * The panel holds no control, so it takes focus itself. Focus from the
 * keyboard rings it; a mouse click shows no ring.
 */
export const TextOnly: Story = {
  play: async ({ canvas, canvasElement, userEvent }) => {
    const page = within(canvasElement.ownerDocument.body);
    const trigger = canvas.getByRole("button", { name: "Shipping" });
    await userEvent.click(trigger);
    const panel = await page.findByRole("dialog", { name: "Shipping" });
    await expect(panel).toHaveFocus();
    // A simulated click does not tell the browser a pointer was used, so
    // focus the panel the way a real click leaves it: not focus-visible.
    panel.blur();
    const blurred = focusLook(panel);
    panel.focus({ focusVisible: false } as FocusOptions);
    await expect(panel.matches(":focus-visible")).toBe(false);
    await expect(focusLook(panel)).toBe(blurred);
    await userEvent.tab({ shift: true });
    await expect(trigger).toHaveFocus();
    await userEvent.tab();
    await expect(panel).toHaveFocus();
    await expect(panel.matches(":focus-visible")).toBe(true);
    await expect(focusLook(panel)).not.toBe(blurred);
  },
  render: () => (
    <Popover>
      <PopoverTrigger className="rounded-md border px-4 py-2 text-sm hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        Shipping
      </PopoverTrigger>
      <PopoverContent aria-labelledby="popover-text-title">
        <p className="text-sm font-semibold" id="popover-text-title">
          Shipping
        </p>
        <p className="text-sm text-muted-foreground">
          Orders leave the warehouse within two working days.
        </p>
      </PopoverContent>
    </Popover>
  ),
  // Its play function opens the popover on load: the visual diff would
  // capture it mid-play.
  tags: ["visual-skip"],
};

/**
 * Opens the popover and fills in both dimensions. It ends open.
 */
export const Demo: Story = {
  parameters: { demo: { durationMs: 6500 } },
  play: demoPlay(async (demo, { canvas, canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await demo.click(canvas.getByRole("button", { name: "Dimensions" }));
    const popover = await page.findByRole("dialog", { name: "Dimensions" });
    const width = within(popover).getByRole("textbox", { name: "Width" });
    const height = within(popover).getByRole("textbox", { name: "Height" });
    await demo.type(width, "320px");
    await demo.type(height, "48px");
    await expect(width).toHaveValue("320px");
    await expect(height).toHaveValue("48px");
  }),
  render: () => (
    <Popover>
      <PopoverTrigger className="rounded-md border px-4 py-2 text-sm hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        Dimensions
      </PopoverTrigger>
      <PopoverContent aria-labelledby="popover-demo-title">
        <div className="grid gap-3">
          <p className="text-sm font-semibold" id="popover-demo-title">
            Dimensions
          </p>
          <div className="grid grid-cols-3 items-center gap-2">
            <Label htmlFor="popover-demo-width">Width</Label>
            <Input className="col-span-2 h-8" id="popover-demo-width" placeholder="100%" />
          </div>
          <div className="grid grid-cols-3 items-center gap-2">
            <Label htmlFor="popover-demo-height">Height</Label>
            <Input className="col-span-2 h-8" id="popover-demo-height" placeholder="25px" />
          </div>
        </div>
      </PopoverContent>
    </Popover>
  ),
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
