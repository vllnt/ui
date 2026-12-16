import { createRequire } from "node:module";

import { expect } from "@playwright/experimental-ct-react";
import type { Page } from "playwright";

import { expectRendered, test } from "../../../../playwright/ct";

import { DataRing, DataRingSeries } from "./data-ring";

const axePath = createRequire(import.meta.url).resolve("axe-core/axe.min.js");

async function axeViolations(page: Page): Promise<string[]> {
  await page.addScriptTag({ path: axePath });
  return page.evaluate(async () => {
    const results = await window.axe.run(document.body, {
      runOnly: {
        type: "tag",
        values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"],
      },
    });
    return results.violations.map(
      (violation) =>
        `${violation.id}: ${violation.nodes.map((node) => node.target.join(" ")).join(", ")}`,
    );
  });
}

const usage = (
  <DataRing centerLabel="62%" label="Plan usage">
    <DataRingSeries
      label="Credits"
      threshold={80}
      tone="warning"
      unit="%"
      value={62}
    />
    <DataRingSeries label="Storage" tone="success" unit="%" value={34} />
    <DataRingSeries label="Errors" tone="danger" unit="%" value={91} />
    <DataRingSeries label="Requests" />
  </DataRing>
);

test.describe("DataRing Visual", () => {
  test("draws concentric rings that step inward and sit inside the chart", async ({
    mount,
    page,
  }) => {
    const component = await mount(usage);
    await expectRendered(component);
    const chart = await component.getByRole("meter").first().boundingBox();
    const boxes = await Promise.all(
      (await component.getByRole("meter").all()).map((meter) =>
        meter.boundingBox(),
      ),
    );
    expect(chart).not.toBeNull();
    const sizes = boxes.map((box) => box?.width ?? 0);
    expect(sizes).toEqual([160, 132, 104, 76]);
    const centres = boxes.map((box) => [
      (box?.x ?? 0) + (box?.width ?? 0) / 2,
      (box?.y ?? 0) + (box?.height ?? 0) / 2,
    ]);
    for (const [x, y] of centres) {
      expect(x).toBeCloseTo(centres[0]?.[0] ?? 0, 0);
      expect(y).toBeCloseTo(centres[0]?.[1] ?? 0, 0);
    }
    expect(await page.locator("[data-threshold-ring-tick]").count()).toBe(1);
  });

  test("an empty ring draws no arc and keeps its place", async ({ mount }) => {
    const component = await mount(usage);
    const display = (name: string) =>
      component
        .getByRole("meter", { name })
        .locator("[data-threshold-ring-arc]")
        .evaluate((arc) => getComputedStyle(arc).display);
    expect(await display("Requests")).toBe("none");
    expect(await display("Credits")).not.toBe("none");
    await expect(component.getByRole("meter", { name: "Requests" })).toBeVisible();
    await expect(component.getByText("no data yet")).toBeVisible();
  });

  test("rings and rows keep their place when a long value arrives", async ({
    mount,
  }) => {
    const component = await mount(
      <DataRing label="Plan usage">
        <DataRingSeries label="Credits" unit="%" value={62} />
        <DataRingSeries label="Requests" />
      </DataRing>,
    );
    const place = async () => ({
      rings: await Promise.all(
        (await component.getByRole("meter").all()).map((ring) =>
          ring.boundingBox(),
        ),
      ),
      rows: (
        await Promise.all(
          (await component.locator("li").all()).map((row) => row.boundingBox()),
        )
      ).map((box) => ({ height: box?.height, x: box?.x, y: box?.y })),
    });
    const before = await place();
    await component.update(
      <DataRing label="Plan usage">
        <DataRingSeries label="Credits" unit="%" value={62} />
        <DataRingSeries
          label="Requests"
          max={100_000}
          unit="requests"
          value={12_345}
        />
      </DataRing>,
    );
    await expect(
      component.getByText("12345 of 100000 requests"),
    ).toBeVisible();
    expect(await place()).toEqual(before);
  });

  test("keeps the rings in place on a phone when a long value arrives", async ({
    mount,
    page,
  }) => {
    await page.setViewportSize({ height: 844, width: 390 });
    const component = await mount(
      <DataRing label="Plan usage">
        <DataRingSeries label="Requests" />
      </DataRing>,
    );
    const ring = component.getByRole("meter", { name: "Requests" });
    const before = await ring.boundingBox();
    await component.update(
      <DataRing label="Plan usage">
        <DataRingSeries
          label="Requests"
          max={100_000}
          unit="requests"
          value={12_345}
        />
      </DataRing>,
    );
    await expect(
      component.getByText("12345 of 100000 requests"),
    ).toBeVisible();
    expect(await ring.boundingBox()).toEqual(before);
  });

  test("fits a phone and never scrolls sideways", async ({ mount, page }) => {
    await page.setViewportSize({ height: 844, width: 390 });
    const component = await mount(usage);
    await expectRendered(component);
    const overflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test("draws no legend when it is hidden, and the ring still says its value", async ({
    mount,
  }) => {
    const component = await mount(
      <DataRing label="Plan usage" legend="hidden">
        <DataRingSeries label="Credits" unit="%" value={62} />
      </DataRing>,
    );
    await expect(component.locator("ul")).toHaveCount(0);
    await expect(component.getByText("62%")).toHaveCount(0);
    await expect(
      component.getByRole("meter", { name: "Credits" }),
    ).toHaveAttribute("aria-valuetext", "62%");
  });

  test("reads each series once in the accessibility tree", async ({
    mount,
  }) => {
    const component = await mount(usage);
    const tree = await component.ariaSnapshot();
    const names = ["Credits", "Storage", "Errors", "Requests"];
    expect(
      names.map((name) => tree.split(`"${name}"`).length - 1),
    ).toEqual([1, 1, 1, 1]);
  });

  for (const scheme of ["light", "dark"] as const) {
    test(`passes axe with colour contrast in ${scheme} mode`, async ({
      mount,
      page,
    }) => {
      await page.emulateMedia({ colorScheme: scheme });
      await page.evaluate((dark) => {
        document.documentElement.classList.toggle("dark", dark);
        document.documentElement.lang = "en";
        document.title = "DataRing";
      }, scheme === "dark");
      const component = await mount(
        <div className="bg-background p-6">{usage}</div>,
      );
      await expectRendered(component);
      expect(await axeViolations(page)).toEqual([]);
    });
  }
});
