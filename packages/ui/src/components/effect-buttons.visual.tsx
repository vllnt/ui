import { expect } from "@playwright/experimental-ct-react";
import type { Locator, Page } from "playwright/test";

import { test } from "../../playwright/ct";
import {
  EffectButtonsPreview,
  LongEffectLabelsPreview,
  MagneticRowPreview,
} from "./effect-buttons.visual.fixture";

async function setMode(page: Page, mode: "pointer" | "touch" | "spatial") {
  await page.locator("html").evaluate((root, input) => {
    root.dataset.input = input;
  }, mode);
}

async function bounds(locator: Locator) {
  const box = await locator.boundingBox();
  if (!box) throw new Error("Expected a visible control");
  return box;
}

for (const name of ["Shimmer", "Shiny", "Magnetic"]) {
  test(`${name} applies consumer padding and size to the visible button`, async ({
    mount,
    page,
  }) => {
    await mount(<EffectButtonsPreview />);
    await setMode(page, "pointer");
    const unpadded = page.getByRole("button", { name: `${name} unpadded` });
    const wide = page.getByRole("button", { name: `${name} wide` });
    const fixed = page.getByRole("button", { name: `${name} fixed` });
    const square = page.getByRole("button", { name: `${name} square` });
    const natural = await bounds(unpadded);
    expect((await bounds(wide)).width).toBe(natural.width + 64);
    expect(await bounds(fixed)).toMatchObject({
      height: 32,
      width: name === "Shiny" ? 34 : 32,
    });
    expect(await bounds(square)).toMatchObject({ height: 32, width: 32 });
    expect(natural.height).toBe(
      name === "Shimmer" ? 20 : name === "Shiny" ? 22 : 24,
    );
  });

  for (const [mode, minimum] of [
    ["touch", 44],
    ["spatial", 60],
  ] as const) {
    test(`${name} has a ${minimum}px hit area in ${mode} mode`, async ({
      mount,
      page,
    }) => {
      await mount(<EffectButtonsPreview />);
      await setMode(page, mode);
      const button = page.getByRole("button", { name: `${name} square` });
      expect(await bounds(button)).toMatchObject({ height: 32, width: 32 });
      expect(
        await button.evaluate((element, side) => {
          const { height, left, top, width } = element.getBoundingClientRect();
          const centreX = left + width / 2;
          const centreY = top + height / 2;
          const edge = side / 2 - 0.5;
          return Array.from({ length: side }, (_, i) => i - edge).every(
            (offset) =>
              element.contains(
                document.elementFromPoint(centreX - edge, centreY + offset),
              ) &&
              element.contains(
                document.elementFromPoint(centreX + edge, centreY + offset),
              ) &&
              element.contains(
                document.elementFromPoint(centreX + offset, centreY - edge),
              ) &&
              element.contains(
                document.elementFromPoint(centreX + offset, centreY + edge),
              ),
          );
        }, minimum),
      ).toBe(true);
    });
  }
}

for (const name of ["Shimmer", "Shiny"]) {
  test(`${name} clips its centred label at the button boundary`, async ({
    mount,
    page,
  }) => {
    await mount(<LongEffectLabelsPreview />);
    await setMode(page, "spatial");
    const label = page.getByText(`${name}LabelWithoutBreaks`, { exact: true });
    const { centred, inside, outside } = await label.evaluate((element) => {
      const button = element.closest("button");
      if (!button) throw new Error("Expected a native button");
      const { height, left, right, top, width } =
        button.getBoundingClientRect();
      const text = element.getBoundingClientRect();
      const y = top + height / 2;
      return {
        centred:
          Math.abs(text.left + text.width / 2 - (left + width / 2)) < 0.5,
        inside: element.contains(document.elementFromPoint(right - 3, y)),
        outside: button.contains(document.elementFromPoint(right + 2, y)),
      };
    });
    expect({ centred, inside, outside }).toEqual({
      centred: true,
      inside: true,
      outside: false,
    });
  });
}

test.describe("mouse and touch on the same device", () => {
  test.use({ hasTouch: true });

  for (const linkFirst of [true, false]) {
    test(`translated Magnetic leaves the ${linkFirst ? "earlier" : "later"} link tappable`, async ({
      mount,
      page,
    }) => {
      await mount(<MagneticRowPreview linkFirst={linkFirst} />);
      await setMode(page, "spatial");
      const button = page.getByRole("button", { name: "Magnetic" });
      const link = page.getByRole("link", { name: "Adjacent" });
      await page.keyboard.press("Tab");
      if (linkFirst) await page.keyboard.press("Tab");
      await expect(button).toBeFocused();
      await expect(button).not.toHaveCSS("box-shadow", "none");
      const before = await bounds(button);
      const adjacent = await bounds(link);
      const direction = linkFirst ? -1 : 1;
      await page.mouse.move(
        before.x + before.width / 2,
        before.y + before.height / 2 + direction * 4,
      );
      await expect
        .poll(async () => direction * ((await bounds(button)).y - before.y))
        .toBeGreaterThan(3);

      const x = adjacent.x + adjacent.width / 2;
      const y = adjacent.y + (linkFirst ? adjacent.height - 2 : 2);
      const moved = await bounds(button);
      expect(Math.abs(y - (moved.y + moved.height / 2))).toBeLessThan(30);
      expect(
        await link.evaluate(
          (element, point) =>
            element.contains(document.elementFromPoint(point.x, point.y)),
          { x, y },
        ),
      ).toBe(true);
      await page.touchscreen.tap(x, y);
      await expect(page).toHaveURL(/#adjacent$/);
    });
  }
});
