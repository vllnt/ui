import {
  expect,
  type Locator,
  type Page,
  test,
} from "@playwright/experimental-ct-react";

import { TargetSizePreview } from "./target-size.visual.fixture";

/**
 * Spatial S4 (docs/foundations/SPATIAL.md §4.3, issue #849): with
 * `data-input` on the root, every interactive atom accepts a press across at
 * least 24 px (pointer), 44 px (touch) or 60 px (spatial), while static
 * content and gaps keep their size. The hit area is measured the way a press
 * finds it, with `elementFromPoint`: the reach along both axes through the
 * centre, and every point on the edge of the centred square, must land on the
 * control or inside it.
 */

const MODES = { pointer: 24, spatial: 60, touch: 44 } as const;

type Mode = keyof typeof MODES;

type Box = { height: number; width: number; x: number; y: number };

type Target = {
  /** The element a press lands on. */
  find: (page: Page) => Locator;
  /** The modes it must meet, when not every one. */
  modes?: readonly Mode[];
  name: string;
};

const TARGETS: readonly Target[] = [
  {
    find: (page) => page.getByRole("checkbox", { name: "Checkbox" }),
    name: "Checkbox",
  },
  {
    find: (page) => page.getByRole("radio", { exact: true, name: "Radio" }),
    name: "RadioGroupItem",
  },
  { find: (page) => page.getByRole("switch"), name: "Switch" },
  {
    find: (page) => page.getByRole("slider").locator("xpath=.."),
    name: "Slider thumb",
  },
  ...[1, 2, 3, 4, 5].map((stars) => ({
    find: (page: Page) =>
      page.getByRole("radio", {
        exact: true,
        name: `${stars} star${stars === 1 ? "" : "s"}`,
      }),
    // Neighbouring stars sit 24 px apart and the gap must not change, so
    // each star's own area is that 24 px pitch; a bigger star target needs
    // the density decision of SPATIAL.md Q3.
    modes: ["pointer"] as const,
    name: `Rating star ${stars}`,
  })),
  {
    find: (page) => page.getByRole("button", { exact: true, name: "Small" }),
    name: "Button sm",
  },
  {
    find: (page) => page.getByRole("button", { exact: true, name: "Icon" }),
    name: "Button icon",
  },
  {
    find: (page) => page.getByRole("button", { exact: true, name: "Large" }),
    name: "Button lg",
  },
  {
    find: (page) => page.getByRole("button", { exact: true, name: "Toggle" }),
    name: "Toggle sm",
  },
];

async function setMode(page: Page, mode: Mode): Promise<void> {
  await page.evaluate((value) => {
    document.documentElement.dataset.input = value;
  }, mode);
}

/**
 * How far a press lands on `locator` across each axis through its centre, and
 * whether every point of the centred `minimum` x `minimum` square does.
 */
async function hitArea(
  locator: Locator,
  minimum: number,
): Promise<{ height: number; square: boolean; width: number }> {
  return locator.evaluate((element, side) => {
    const rect = element.getBoundingClientRect();
    const centre = {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    };
    const lands = (x: number, y: number) => {
      const hit = document.elementFromPoint(x, y);
      return hit !== null && (hit === element || element.contains(hit));
    };
    /** How far a press still lands on the element, going one way from the centre. */
    const reach = (dx: number, dy: number) => {
      let distance = 0;
      while (
        distance < 200 &&
        lands(centre.x + dx * (distance + 1), centre.y + dy * (distance + 1))
      ) {
        distance += 1;
      }
      return distance;
    };
    // One pixel inside the square's edge: where two neighbours' areas meet,
    // the browser may give the shared edge to either.
    const half = side / 2 - 1;
    const steps = Array.from({ length: side - 1 }, (_, index) => index - half);
    const square = steps.every((offset) =>
      [
        [centre.x + offset, centre.y - half],
        [centre.x + offset, centre.y + half],
        [centre.x - half, centre.y + offset],
        [centre.x + half, centre.y + offset],
      ].every(([x, y]) => lands(x, y)),
    );
    return {
      height: reach(0, -1) + reach(0, 1) + 1,
      square,
      width: reach(-1, 0) + reach(1, 0) + 1,
    };
  }, minimum);
}

async function box(locator: Locator): Promise<Box> {
  const found = await locator.boundingBox();
  expect(found).not.toBeNull();
  return found ?? { height: 0, width: 0, x: 0, y: 0 };
}

/** What must not move: static content, a gap, and each control's visible box. */
async function layout(page: Page): Promise<Record<string, Box | number>> {
  const one = await box(page.getByRole("button", { exact: true, name: "One" }));
  const two = await box(page.getByRole("button", { exact: true, name: "Two" }));
  const visible: Record<string, Box> = {};
  for (const target of TARGETS) {
    visible[target.name] = await box(target.find(page));
  }
  return {
    gap: two.x - (one.x + one.width),
    static: await box(page.getByTestId("static")),
    ...visible,
  };
}

test.use({ viewport: { height: 900, width: 1280 } });

for (const [mode, minimum] of Object.entries(MODES) as [Mode, number][]) {
  test(`every interactive atom has a hit area of at least ${minimum} px with data-input="${mode}"`, async ({
    mount,
    page,
  }) => {
    await mount(<TargetSizePreview />);
    await setMode(page, mode);
    const short: string[] = [];
    for (const target of TARGETS.filter(
      ({ modes }) => modes === undefined || modes.includes(mode),
    )) {
      const area = await hitArea(target.find(page), minimum);
      if (!area.square || area.width < minimum || area.height < minimum) {
        short.push(`${target.name}: ${area.width} x ${area.height}`);
      }
    }
    expect(short, `hit areas under ${minimum} px`).toEqual([]);
  });
}

test("a control without a hit area of its own fails the measure", async ({
  mount,
  page,
}) => {
  await mount(<TargetSizePreview />);
  await setMode(page, "pointer");
  const area = await hitArea(page.getByTestId("planted"), MODES.pointer);
  expect(area).toEqual({ height: 16, square: false, width: 16 });
});

test("static content, gaps and visible boxes are the same in every mode", async ({
  mount,
  page,
}) => {
  await mount(<TargetSizePreview />);
  await setMode(page, "pointer");
  const pointer = await layout(page);
  for (const mode of ["touch", "spatial"] as const) {
    await setMode(page, mode);
    expect(await layout(page), mode).toEqual(pointer);
  }
});
