import {
  expect,
  test,
  type Locator,
  type Page,
  type TestInfo,
} from "@playwright/test";

import { buildConsumer, mountConsumer } from "./registry-consumer";

const EFFECT_BUTTONS = {
  "shimmer-button": {
    component: "ShimmerButton",
    label: "Shimmer",
    markup: `<ShimmerButton className="size-8 p-0" aria-label="Shimmer"
      onClick={(event) => { event.currentTarget.dataset.activated = "true"; }}>
      Go
    </ShimmerButton>`,
  },
  "shiny-button": {
    component: "ShinyButton",
    label: "Shiny",
    markup:
      '<ShinyButton className="size-8 p-0" aria-label="Shiny">Go</ShinyButton>',
  },
  "magnetic-button": {
    component: "MagneticButton",
    label: "Magnetic",
    markup: `
      <MagneticButton className="size-8 p-0" aria-label="Magnetic">Go</MagneticButton>
      <div className="flex w-36 flex-wrap gap-1" data-hit-row="">
        <MagneticButton className="h-8 w-full" strength={1}>Moving button</MagneticButton>
        <a className="flex h-11 w-full items-center" href="#adjacent">Adjacent link</a>
      </div>`,
  },
} as const;

function buildButtonConsumer(
  item: string,
  component: string,
  markup: string,
  testInfo: TestInfo,
) {
  return buildConsumer(
    item,
    `
import { createRoot } from "react-dom/client";
import "@vllnt/ui/styles.css";
import { ${component} } from "./components/ui/${item}";

createRoot(document.getElementById("root")).render(
  <main className="flex flex-col items-start gap-16 p-16">${markup}</main>,
);
`,
    testInfo,
  );
}

async function bounds(locator: Locator) {
  const box = await locator.boundingBox();
  if (!box) throw new Error("Expected a visible control");
  return box;
}

test.describe.configure({ mode: "default" });
test.use({ hasTouch: true });

async function renderConsumer(
  page: Page,
  consumer: Awaited<ReturnType<typeof buildConsumer>>,
  label: string,
) {
  await mountConsumer(page, consumer);
  await expect(
    page.getByRole("button", { name: label, exact: true }),
  ).toBeVisible();
}

test.afterEach(async ({ page }) => {
  expect(await page.pageErrors()).toEqual([]);
});

const INPUT_TARGETS = [
  ["touch", 44],
  ["spatial", 60],
] as const;

async function expectTarget(
  page: Page,
  name: string,
  mode: "touch" | "spatial",
  size: number,
) {
  await page.locator("html").evaluate((root, input) => {
    root.dataset.input = input;
  }, mode);

  const button = page.getByRole("button", { name, exact: true });
  expect(await bounds(button)).toMatchObject({ width: 32, height: 32 });
  const target = await button.evaluate((element, side) => {
    const { x, y, width, height } = element.getBoundingClientRect();
    const centerX = x + width / 2;
    const centerY = y + height / 2;
    const edge = side / 2 - 0.5;
    const hits = (left: number, top: number) =>
      element.contains(document.elementFromPoint(left, top));

    const offsets = Array.from({ length: side }, (_, index) => index - edge);
    const reachesEveryEdge = offsets.every(
      (offset) =>
        hits(centerX - edge, centerY + offset) &&
        hits(centerX + edge, centerY + offset) &&
        hits(centerX + offset, centerY - edge) &&
        hits(centerX + offset, centerY + edge),
    );
    const hitArea = getComputedStyle(element, "::after");
    return {
      width: hitArea.width,
      height: hitArea.height,
      reachesEveryEdge,
    };
  }, size);
  expect.soft(target, `${name} has a ${size}px square ${mode} target`).toEqual({
    width: `${size}px`,
    height: `${size}px`,
    reachesEveryEdge: true,
  });
}

test("standalone registry Button expands its touch and spatial targets", async ({
  page,
}, testInfo) => {
  const consumer = await buildButtonConsumer(
    "button",
    "Button",
    '<Button className="size-8 p-0" aria-label="Button">Go</Button>',
    testInfo,
  );
  await renderConsumer(page, consumer, "Button");
  for (const [mode, size] of INPUT_TARGETS) {
    await expectTarget(page, "Button", mode, size);
  }
});

test.describe("effect buttons", () => {
  const consumers = new Map<string, Awaited<ReturnType<typeof buildConsumer>>>();
  test.beforeAll(async () => {
    const testInfo = test.info();
    for (const [item, { component, label, markup }] of Object.entries(
      EFFECT_BUTTONS,
    )) {
      consumers.set(
        label,
        await buildButtonConsumer(item, component, markup, testInfo),
      );
    }
  });

  for (const [mode, size] of INPUT_TARGETS) {
    test(`registry effect buttons have ${size}px hit targets in ${mode} mode`, async ({
      page,
    }) => {
      for (const [name, consumer] of consumers) {
        await renderConsumer(page, consumer, name);
        await expectTarget(page, name, mode, size);
      }
    });
  }

  test("Shimmer activates 5px outside its 32px face", async ({ page }) => {
    await renderConsumer(page, consumers.get("Shimmer")!, "Shimmer");
    await page.locator("html").evaluate((root) => {
      root.dataset.input = "touch";
    });
    const button = page.getByRole("button", { name: "Shimmer" });
    const { x, y, width, height } = await bounds(button);
    expect(height).toBe(32);
    await page.touchscreen.tap(x + width / 2, y - 5);
    await expect(button).toHaveAttribute("data-activated", "true");
  });

  test("a moving Magnetic button leaves the adjacent link tappable", async ({
    page,
  }) => {
    await renderConsumer(page, consumers.get("Magnetic")!, "Magnetic");
    await page.locator("html").evaluate((root) => {
      root.dataset.input = "spatial";
    });
    const button = page.getByRole("button", { name: "Moving button" });
    const link = page.getByRole("link", { name: "Adjacent link" });
    const before = await bounds(button);
    const adjacent = await bounds(link);
    await page.mouse.move(
      before.x + before.width / 2,
      before.y + before.height / 2 + 4,
    );
    await expect
      .poll(async () => (await bounds(button)).y - before.y)
      .toBeGreaterThan(3);

    const x = adjacent.x + adjacent.width / 2;
    const y = adjacent.y + 2;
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
});
