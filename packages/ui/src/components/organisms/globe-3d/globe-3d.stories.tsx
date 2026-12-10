import { useState } from "react";

import type { Meta, StoryObj } from "@storybook/react-vite";
import type {} from "@vitest/browser-playwright";
import { expect } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";
import { isStoryGate } from "../../../../.storybook/motion-play";
import { Button } from "../../atoms/button/button";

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

const DEMO_VIEWS = [
  {
    id: "atlantic",
    label: "Atlantic",
    position: { lat: 35, lng: -35 },
  },
  {
    id: "pacific",
    label: "Asia-Pacific",
    position: { lat: 5, lng: 145 },
  },
] as const;

function GlobeDemo() {
  const [viewId, setViewId] = useState<(typeof DEMO_VIEWS)[number]["id"]>(
    DEMO_VIEWS[0].id,
  );
  const view = DEMO_VIEWS.find(({ id }) => id === viewId) ?? DEMO_VIEWS[0];

  return (
    <div className="mx-auto grid max-w-[300px] gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {DEMO_VIEWS.map((item) => (
            <Button
              aria-pressed={item.id === view.id}
              key={item.id}
              onClick={() => {
                setViewId(item.id);
              }}
              size="sm"
              type="button"
              variant={item.id === view.id ? "default" : "outline"}
            >
              {item.label}
            </Button>
          ))}
        </div>
        <span className="text-xs text-muted-foreground" role="status">
          Viewing {view.label}
        </span>
      </div>
      <Globe3D
        autoRotate={false}
        className="max-w-[300px]"
        initialPosition={view.position}
        key={view.id}
      >
        <GlobeMarker
          color="blue"
          id="paris"
          label="Paris"
          lat={48.85}
          lng={2.35}
        />
        <GlobeMarker
          color="red"
          id="ny"
          label="New York"
          lat={40.71}
          lng={-74}
        />
        <GlobeMarker
          color="emerald"
          id="tokyo"
          label="Tokyo"
          lat={35.7}
          lng={139.7}
        />
        <GlobeMarker
          color="rose"
          id="syd"
          label="Sydney"
          lat={-33.9}
          lng={151.2}
        />
        <GlobeArc
          color="cyan"
          from={{ lat: 48.85, lng: 2.35 }}
          id="paris-ny"
          to={{ lat: 40.71, lng: -74 }}
        />
        <GlobeArc
          color="amber"
          from={{ lat: 35.7, lng: 139.7 }}
          id="tokyo-syd"
          to={{ lat: -33.9, lng: 151.2 }}
        />
      </Globe3D>
    </div>
  );
}

/** Switches globe focus from Atlantic hubs to Asia-Pacific routes. */
export const Demo: Story = {
  parameters: { demo: { durationMs: 3700 } },
  play: demoPlay(async (demo, { canvas, canvasElement }) => {
    await expect(
      canvasElement.querySelector('[data-marker-id="paris"]'),
    ).not.toBeNull();
    await expect(
      canvasElement.querySelector('[data-marker-id="tokyo"]'),
    ).toBeNull();

    await demo.click(canvas.getByRole("button", { name: "Asia-Pacific" }));
    await expect(canvas.getByRole("status")).toHaveTextContent(
      "Viewing Asia-Pacific",
    );
    await expect(
      canvasElement.querySelector('[data-marker-id="tokyo"]'),
    ).not.toBeNull();
    await expect(
      canvasElement.querySelector('[data-marker-id="syd"]'),
    ).not.toBeNull();
    await expect(
      canvasElement.querySelector('[data-marker-id="paris"]'),
    ).toBeNull();
  }),
  render: () => <GlobeDemo />,
  // Switching the viewpoint updates the story on load.
  tags: ["demo", "visual-skip"],
};
