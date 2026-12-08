import { readFile } from "node:fs/promises";
import { basename, dirname, isAbsolute, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { expect, test, type Locator } from "@playwright/test";
import uiPreset from "@vllnt/ui/tailwind-preset";
import tailwindcss from "tailwindcss";
import { build } from "vite";

const ITEMS = ["button", "shimmer-button", "shiny-button", "magnetic-button"];
const LABELS = ["Button", "Shimmer", "Shiny", "Magnetic"];
const INSTALL_ROOT = fileURLToPath(
  new URL("../../../packages/ui/", import.meta.url),
);
const DESCRIPTORS = new URL("../public/r/", import.meta.url);
const CONSUMER_URL = "http://registry-consumer.test/";

const ENTRY = `
import { createRoot } from "react-dom/client";
import "@vllnt/ui/styles.css";
import { Button } from "./components/ui/button";
import { ShimmerButton } from "./components/ui/shimmer-button";
import { ShinyButton } from "./components/ui/shiny-button";
import { MagneticButton } from "./components/ui/magnetic-button";

createRoot(document.getElementById("root")).render(
  <main className="flex flex-col items-start gap-16 p-16">
    <div className="flex gap-16">
      <Button className="size-8 p-0" aria-label="Button">Go</Button>
      <ShimmerButton className="size-8 p-0" aria-label="Shimmer"
        onClick={(event) => { event.currentTarget.dataset.activated = "true"; }}>
        Go
      </ShimmerButton>
      <ShinyButton className="size-8 p-0" aria-label="Shiny">Go</ShinyButton>
      <MagneticButton className="size-8 p-0" aria-label="Magnetic">Go</MagneticButton>
    </div>
    <div className="flex w-36 flex-wrap gap-1" data-hit-row="">
      <MagneticButton className="h-8 w-full" strength={1}>Moving button</MagneticButton>
      <a className="flex h-11 w-full items-center" href="#adjacent">Adjacent link</a>
    </div>
  </main>,
);
`;

type Descriptor = { files: { content: string; path: string }[] };

async function buildConsumer() {
  const entry = resolve(INSTALL_ROOT, "registry-hit-targets.tsx");
  const sources = new Map([[entry, ENTRY]]);
  for (const item of ITEMS) {
    const descriptor = JSON.parse(
      await readFile(new URL(`${item}.json`, DESCRIPTORS), "utf8"),
    ) as Descriptor;
    for (const file of descriptor.files) {
      sources.set(
        resolve(INSTALL_ROOT, "components/ui", basename(file.path)),
        file.content,
      );
    }
  }

  // The CLI installs these registry:component files side by side in its UI directory.
  // Tailwind scans their contents and the app entry without writing any files.
  const result = await build({
    configFile: false,
    // Vite leaves these references intact when bundling in library mode.
    define: {
      "process.env": "{}",
      "process.env.NODE_ENV": JSON.stringify("production"),
    },
    root: INSTALL_ROOT,
    logLevel: "error",
    oxc: { jsx: { runtime: "automatic" } },
    plugins: [
      {
        name: "registry-consumer-files",
        resolveId(id, importer) {
          const path = isAbsolute(id)
            ? id
            : importer && id.startsWith(".")
              ? resolve(dirname(importer), id)
              : undefined;
          if (!path) return;
          return [path, `${path}.ts`, `${path}.tsx`].find((file) =>
            sources.has(file),
          );
        },
        load(id) {
          return sources.get(id);
        },
      },
    ],
    css: {
      postcss: {
        plugins: [
          tailwindcss({
            presets: [uiPreset],
            content: [...sources].map(([path, raw]) => ({
              raw,
              extension: path.endsWith(".tsx") ? "tsx" : "ts",
            })),
          }),
        ],
      },
    },
    build: {
      lib: { entry, name: "RegistryConsumer", formats: ["iife"] },
      write: false,
    },
  });
  const bundle = Array.isArray(result) ? result[0] : result;
  if (!bundle || !("output" in bundle)) {
    throw new Error("Expected a consumer bundle");
  }
  const script = bundle.output.find((file) => file.type === "chunk");
  const style = bundle.output.find(
    (file) => file.type === "asset" && file.fileName.endsWith(".css"),
  );
  if (!script || !style || style.type !== "asset") {
    throw new Error("Expected consumer JavaScript and CSS");
  }
  return { script: script.code, style: Buffer.from(style.source).toString() };
}

async function bounds(locator: Locator) {
  const box = await locator.boundingBox();
  if (!box) throw new Error("Expected a visible control");
  return box;
}

test.describe.configure({ mode: "default" });
test.use({ hasTouch: true });

let consumer: Awaited<ReturnType<typeof buildConsumer>>;

test.beforeAll(async () => {
  consumer = await buildConsumer();
});

test.beforeEach(async ({ page }) => {
  await page.route(CONSUMER_URL, (route) =>
    route.fulfill({
      contentType: "text/html",
      body: '<!doctype html><html lang="en"><body><div id="root"></div></body></html>',
    }),
  );
  await page.goto(CONSUMER_URL);
  await page.addStyleTag({ content: consumer.style });
  await page.addScriptTag({ content: consumer.script });
  await expect(page.getByRole("button", { name: "Shimmer" })).toBeVisible();
});

test.afterEach(async ({ page }) => {
  expect(await page.pageErrors()).toEqual([]);
});

for (const [mode, size] of [
  ["touch", 44],
  ["spatial", 60],
] as const) {
  test(`registry buttons have ${size}px hit targets in ${mode} mode`, async ({
    page,
  }) => {
    await page.locator("html").evaluate((root, input) => {
      root.dataset.input = input;
    }, mode);

    for (const name of LABELS) {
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
      expect.soft(
        target,
        `${name} has a ${size}px square ${mode} target`,
      ).toEqual({
        width: `${size}px`,
        height: `${size}px`,
        reachesEveryEdge: true,
      });
    }
  });
}

test("Shimmer activates 5px outside its 32px face", async ({ page }) => {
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
