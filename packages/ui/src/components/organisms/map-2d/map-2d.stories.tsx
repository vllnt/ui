import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, waitFor } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";

import {
  type GeoJSONPolygon,
  type GeoPosition,
  Map2D,
  MapControls,
  MapLayer,
  MapMarker,
  MapPopup,
  MapZoomIn,
  MapZoomOut,
} from "./map-2d";

const FRANCE: GeoJSONPolygon = {
  coordinates: [
    [-5, 51],
    [10, 51],
    [10, 41],
    [-5, 41],
    [-5, 51],
  ],
  id: "france-bbox",
  type: "polygon",
};

const meta = {
  args: {
    center: [2, 48],
    zoom: 2,
  },
  component: Map2D,
  title: "Maps/Map2D",
} satisfies Meta<typeof Map2D>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: (args) => (
    <Map2D {...args}>
      <MapLayer data={[FRANCE]} />
      <MapMarker popup="Paris" position={[2.35, 48.85]} />
      <MapMarker popup="London" position={[-0.13, 51.5]} />
      <MapMarker popup="Berlin" position={[13.4, 52.52]} />
      <MapControls>
        <MapZoomIn />
        <MapZoomOut />
      </MapControls>
    </Map2D>
  ),
};

export const WithBackdrop: Story = {
  args: {
    backdrop:
      "https://placehold.co/1000x500/0d1117/2c3e50/png?text=World+Backdrop",
    backdropAlt: "World map backdrop",
    center: [0, 20],
    zoom: 1,
  },
  render: (args) => (
    <Map2D {...args}>
      <MapMarker popup="New York" position={[-74, 40.7]} />
      <MapMarker popup="Tokyo" position={[139.7, 35.7]} />
      <MapMarker popup="Sydney" position={[151.2, -33.9]} />
      <MapControls>
        <MapZoomIn />
        <MapZoomOut />
      </MapControls>
    </Map2D>
  ),
};

export const WithStandalonePopup: Story = {
  args: { center: [2.35, 48.85], zoom: 4 },
  render: (args) => (
    <Map2D {...args}>
      <MapMarker popup="Paris" position={[2.35, 48.85]} />
      <MapPopup position={[2.35, 48.85]}>
        <p className="text-sm font-medium">Selected: Paris</p>
        <p className="text-xs text-muted-foreground">
          Population: 2.1M (city proper)
        </p>
      </MapPopup>
      <MapControls>
        <MapZoomIn />
        <MapZoomOut />
      </MapControls>
    </Map2D>
  ),
};

export const NoControls: Story = {
  render: (args) => (
    <Map2D {...args}>
      <MapMarker popup="Paris" position={[2.35, 48.85]} />
      <MapMarker popup="London" position={[-0.13, 51.5]} />
    </Map2D>
  ),
};

type City = { name: string; note: string; position: GeoPosition };

const PARIS: City = {
  name: "Paris",
  note: "2.1M people (city proper)",
  position: [2.35, 48.85],
};
const LONDON: City = {
  name: "London",
  note: "8.9M people (Greater London)",
  position: [-0.13, 51.5],
};
const BERLIN: City = {
  name: "Berlin",
  note: "3.7M people (city state)",
  position: [13.4, 52.52],
};

function SelectableCitiesMap(args: Story["args"]) {
  const [selected, setSelected] = useState<City>();
  // Map2D sorts its direct children by type, so each marker is listed here
  // rather than mapped from an array.
  const marker = (city: City) => (
    <MapMarker
      onSelect={() => {
        setSelected(city);
      }}
      position={city.position}
      title={city.name}
    />
  );
  return (
    <Map2D {...args}>
      <MapLayer data={[FRANCE]} />
      {marker(PARIS)}
      {marker(LONDON)}
      {marker(BERLIN)}
      {selected ? (
        <MapPopup position={selected.position}>
          <p className="text-sm font-medium">{selected.name}</p>
          <p className="text-xs text-muted-foreground">{selected.note}</p>
        </MapPopup>
      ) : null}
      <MapControls>
        <MapZoomIn />
        <MapZoomOut />
      </MapControls>
    </Map2D>
  );
}

/**
 * Selects London, then Berlin, zooms in twice and selects Paris. It ends
 * zoomed in on Paris, with its popup open.
 */
export const Demo: Story = {
  parameters: { demo: { durationMs: 8000 } },
  play: demoPlay(async (demo, { canvas, canvasElement }) => {
    for (const city of ["London", "Berlin"]) {
      await demo.click(canvas.getByRole("button", { name: city }));
      await expect(await canvas.findByText(city, { selector: "p" })).toBeVisible();
    }
    const zoomIn = canvas.getByRole("button", { name: "Zoom in" });
    await demo.click(zoomIn);
    await demo.click(zoomIn);
    const stage = canvasElement.querySelector("svg[data-zoom]");
    await waitFor(() => expect(stage).toHaveAttribute("data-zoom", "4.5"));
    await demo.click(canvas.getByRole("button", { name: "Paris" }));
    await expect(await canvas.findByText("Paris", { selector: "p" })).toBeVisible();
  }),
  render: (args) => <SelectableCitiesMap {...args} />,
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
