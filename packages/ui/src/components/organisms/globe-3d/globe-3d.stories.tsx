import type { Meta, StoryObj } from "@storybook/react-vite";
import type {} from "@vitest/browser-playwright";
import { expect } from "storybook/test";

import { isStoryGate } from "../../../../.storybook/motion-play";

import { Globe3D, GlobeArc, GlobeMarker } from "./globe-3d";

const meta = {
  args: {
    autoRotate: true,
    initialPosition: { lat: 20, lng: 0 },
    rotationSpeed: 8,
  },
  component: Globe3D,
  title: "Maps/Globe3D",
} satisfies Meta<typeof Globe3D>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  // Rotates on its own; Static covers the same globe in the visual diff.
  tags: ["visual-skip"],
  render: (args) => (
    <Globe3D {...args}>
      <GlobeMarker color="blue" id="paris" label="Paris" lat={48.85} lng={2.35} />
      <GlobeMarker color="red" id="ny" label="New York" lat={40.71} lng={-74} />
      <GlobeMarker color="emerald" id="tokyo" label="Tokyo" lat={35.7} lng={139.7} />
      <GlobeMarker color="rose" id="syd" label="Sydney" lat={-33.9} lng={151.2} />
      <GlobeArc
        color="cyan"
        from={{ lat: 48.85, lng: 2.35 }}
        id="paris-ny"
        to={{ lat: 40.71, lng: -74 }}
      />
      <GlobeArc
        color="amber"
        from={{ lat: 40.71, lng: -74 }}
        id="ny-tokyo"
        to={{ lat: 35.7, lng: 139.7 }}
      />
    </Globe3D>
  ),
};

export const Static: Story = {
  args: {
    autoRotate: false,
    initialPosition: { lat: 30, lng: -30 },
  },
  render: (args) => (
    <Globe3D {...args}>
      <GlobeMarker color="blue" id="paris" label="Paris" lat={48.85} lng={2.35} />
      <GlobeMarker color="red" id="ny" label="New York" lat={40.71} lng={-74} />
    </Globe3D>
  ),
};

export const SlowRotation: Story = {
  // Rotates on its own; Static covers the same globe in the visual diff.
  tags: ["visual-skip"],
  args: {
    autoRotate: true,
    rotationSpeed: 2,
  },
  render: (args) => (
    <Globe3D {...args}>
      <GlobeMarker color="cyan" id="lagos" label="Lagos" lat={6.5} lng={3.4} />
      <GlobeMarker color="purple" id="mumbai" label="Mumbai" lat={19.07} lng={72.87} />
      <GlobeMarker color="rose" id="seoul" label="Seoul" lat={37.57} lng={126.98} />
    </Globe3D>
  ),
};

/** A real pointer drag rotates the globe, including with reduced motion. */
export const DragGlobe: Story = {
  args: { ...Static.args },
  globals: { viewport: { isRotated: false, value: "mobile2" } },
  play: async ({ canvasElement }) => {
    // Pointer capture requires a real pointer; the Vitest browser drives it.
    if (!isStoryGate()) return;

    const { page } = await import("vitest/browser");
    const globe = page.getByRole("region", { exact: true, name: "Globe" });
    const sphere = canvasElement.querySelector("svg[data-rotation-lng]");
    await expect(sphere).toHaveAttribute("data-rotation-lng", "30");
    await expect(sphere).toHaveAttribute("data-rotation-lat", "30");
    await globe.dropTo(globe, {
      sourcePosition: { x: 120, y: 120 },
      targetPosition: { x: 170, y: 145 },
    });
    await expect(sphere).toHaveAttribute("data-rotation-lng", "50");
    await expect(sphere).toHaveAttribute("data-rotation-lat", "20");
  },
  render: Static.render,
  tags: ["visual-skip"],
};
