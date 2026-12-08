import { expect } from "@playwright/experimental-ct-react";
import { expectRendered, test } from "../../../../playwright/ct";

import {
  type GeoJSONPolygon,
  Map2D,
  MapControls,
  MapLayer,
  MapMarker,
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

test.describe("Map2D Visual", () => {
  test("default", async ({ mount }) => {
    const component = await mount(
      <Map2D center={[2, 48]} zoom={2}>
        <MapLayer data={[FRANCE]} />
        <MapMarker popup="Paris" position={[2.35, 48.85]} />
        <MapMarker popup="London" position={[-0.13, 51.5]} />
        <MapMarker popup="Berlin" position={[13.4, 52.52]} />
        <MapControls>
          <MapZoomIn />
          <MapZoomOut />
        </MapControls>
      </Map2D>,
    );
    await expectRendered(component);
  });
});

test.describe("Map2D marker labels", () => {
  const MARKERS = (
    <Map2D center={[0, 20]}>
      <MapMarker popup="Paris" position={[2.35, 48.85]} />
      <MapMarker popup="Tokyo" position={[139.7, 35.7]} />
    </Map2D>
  );

  test("show on keyboard focus and hide on Escape", async ({ mount, page }) => {
    const component = await mount(MARKERS);
    const paris = component.locator("[role=tooltip]", { hasText: "Paris" });
    const tokyo = component.locator("[role=tooltip]", { hasText: "Tokyo" });
    await expect(paris).toBeHidden();
    await page.keyboard.press("Tab");
    await expect(paris).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(paris).toBeHidden();
    await page.keyboard.press("Tab");
    await expect(tokyo).toBeVisible();
    await expect(paris).toBeHidden();
  });

  test("show on mouse hover", async ({ mount, page }) => {
    const component = await mount(MARKERS);
    const paris = component.locator("[role=tooltip]", { hasText: "Paris" });
    await component.getByRole("button", { name: "Paris" }).hover();
    await expect(paris).toBeVisible();
    await page.mouse.move(0, 0);
    await expect(paris).toBeHidden();
  });

  test("show on a scripted pointer enter", async ({ mount }) => {
    const component = await mount(MARKERS);
    const paris = component.locator("[role=tooltip]", { hasText: "Paris" });
    await component
      .getByRole("button", { name: "Paris" })
      .dispatchEvent("pointerover");
    await expect(paris).toBeVisible();
  });
});

test.describe("Map2D marker labels on touch", () => {
  test.use({ hasTouch: true });

  test("show on tap", async ({ mount }) => {
    const component = await mount(
      <Map2D center={[2, 48]} zoom={2}>
        <MapMarker popup="Paris" position={[2.35, 48.85]} />
      </Map2D>,
    );
    await component.getByRole("button", { name: "Paris" }).tap();
    await expect(
      component.locator("[role=tooltip]", { hasText: "Paris" }),
    ).toBeVisible();
  });
});
