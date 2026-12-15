import { expect } from "@playwright/experimental-ct-react";
import { test } from "../../playwright/ct";
import type { Locator, Page } from "playwright/test";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "./atoms/dialog/dialog";
import { Display } from "./atoms/display/display";
import { Heading } from "./atoms/heading/heading";
import { Prose } from "./atoms/prose/prose";
import { Text } from "./atoms/text/text";

test.describe("Typography token wiring (#465)", () => {
  test("Heading renders the semantic element for every level", async ({
    mount,
    page,
  }) => {
    await mount(
      <div>
        <Heading level={1}>Level one</Heading>
        <Heading level={2}>Level two</Heading>
        <Heading level={3}>Level three</Heading>
        <Heading level={4}>Level four</Heading>
        <Heading level={5}>Level five</Heading>
        <Heading level={6}>Level six</Heading>
      </div>,
    );

    for (let level = 1; level <= 6; level += 1) {
      await expect(page.getByRole("heading", { level })).toBeVisible();
    }
  });

  test("Heading defaults to sans/500, then a theme overrides family + weight via tokens alone", async ({
    mount,
    page,
  }) => {
    await mount(<Heading level={1}>Brandable heading</Heading>);

    const heading = page.getByRole("heading", { level: 1 });
    await expect(heading).toHaveText("Brandable heading");

    // Default house style: the display family resolves to the sans stack
    // (JetBrains Mono first, issue #768), weight 500.
    const defaultFamily = await heading.evaluate(
      (node) => getComputedStyle(node).fontFamily,
    );
    const defaultWeight = await heading.evaluate(
      (node) => getComputedStyle(node).fontWeight,
    );
    expect(defaultFamily.toLowerCase()).toMatch(
      /^"?jetbrains mono"?, ui-monospace/,
    );
    expect(defaultWeight).toBe("500");

    // A brand theme overrides the tokens — no library edit, no extra className.
    await page.evaluate(() => {
      document.documentElement.style.setProperty(
        "--font-display",
        "Georgia, serif",
      );
      document.documentElement.style.setProperty(
        "--font-weight-heading",
        "800",
      );
    });

    const themedFamily = await heading.evaluate(
      (node) => getComputedStyle(node).fontFamily,
    );
    const themedWeight = await heading.evaluate(
      (node) => getComputedStyle(node).fontWeight,
    );
    expect(themedFamily.toLowerCase()).toContain("georgia");
    expect(themedWeight).toBe("800");
  });

  test("Text resolves the sans body token", async ({ mount, page }) => {
    await mount(<Text>Body copy</Text>);

    const family = await page
      .getByText("Body copy")
      .evaluate((node) => getComputedStyle(node).fontFamily);
    expect(family.toLowerCase()).toMatch(/^"?jetbrains mono"?, ui-monospace/);
  });
});

test.describe("Display respects prefers-reduced-motion (#465)", () => {
  test("plays the reveal when motion is allowed", async ({ mount, page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await mount(<Display animated>Motion allowed</Display>);

    const animationName = await page
      .getByText("Motion allowed")
      .evaluate((node) => getComputedStyle(node).animationName);
    expect(animationName).toBe("vllnt-animated-text-reveal");
  });

  test("does not animate under prefers-reduced-motion: reduce", async ({
    mount,
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await mount(<Display animated>Motion reduced</Display>);

    const animationName = await page
      .getByText("Motion reduced")
      .evaluate((node) => getComputedStyle(node).animationName);
    expect(animationName).toBe("none");
  });
});

type Computed = { fontSize: number; fontWeight: string; lineHeight: number };

function computedOf(target: Locator): Promise<Computed> {
  return target.evaluate((node) => {
    const style = getComputedStyle(node);
    return {
      fontSize: Number.parseFloat(style.fontSize),
      fontWeight: style.fontWeight,
      lineHeight: Number.parseFloat(style.lineHeight),
    };
  });
}

async function setMode(page: Page, mode: "dark" | "light"): Promise<void> {
  await page.evaluate((value) => {
    document.documentElement.classList.toggle("dark", value === "dark");
  }, mode);
}

const stepLabels = [
  "Display step",
  "Heading one",
  "Heading two",
  "Heading three",
  "Heading four",
];

const typeSteps = (
  <>
    <Display as="p">Display step</Display>
    <Heading level={1}>Heading one</Heading>
    <Heading level={2}>Heading two</Heading>
    <Heading level={3}>Heading three</Heading>
    <Heading level={4}>Heading four</Heading>
  </>
);

const portalDialog = (
  <Dialog defaultOpen>
    <DialogContent>
      <DialogTitle>Portal title</DialogTitle>
      <DialogDescription>Portal description</DialogDescription>
      <Heading level={1}>Portal heading</Heading>
    </DialogContent>
  </Dialog>
);

/** A portal mounts under `<body>`, not inside the root the test mounted into. */
function isOutsideMountRoot(target: Locator): Promise<boolean> {
  return target.evaluate((node) => {
    const root = document.getElementById("root");
    return root !== null && !root.contains(node);
  });
}

const viewports = [
  { marketing: [60, 48, 36, 30, 24], width: 1280 },
  { marketing: [36, 32, 26, 22, 20], width: 390 },
] as const;
const denseSizes = [28, 20, 14, 13, 13];
const denseLineHeights = [1.1, 1.3, 1.4, 1.4, 1.4];
const modes = ["light", "dark"] as const;

test.describe("Marketing type scale (data-type-scale)", () => {
  for (const mode of modes) {
    for (const { marketing, width } of viewports) {
      test(`sets the heading steps at ${width}px in ${mode} mode`, async ({
        mount,
        page,
      }) => {
        await page.setViewportSize({ height: 800, width });
        await setMode(page, mode);
        await mount(<div data-type-scale="marketing">{typeSteps}</div>);

        for (const [index, label] of stepLabels.entries()) {
          const { fontSize, fontWeight, lineHeight } = await computedOf(
            page.getByText(label),
          );
          expect(fontSize, `${label} size`).toBeCloseTo(
            marketing[index] ?? 0,
            0,
          );
          expect(lineHeight, `${label} line height`).toBeCloseTo(
            fontSize * 1.2,
            1,
          );
          expect(fontWeight, `${label} weight`).toBe("600");
        }
      });

      test(`keeps the dense values without the attribute at ${width}px in ${mode} mode`, async ({
        mount,
        page,
      }) => {
        await page.setViewportSize({ height: 800, width });
        await setMode(page, mode);
        await mount(<div>{typeSteps}</div>);

        for (const [index, label] of stepLabels.entries()) {
          const { fontSize, fontWeight, lineHeight } = await computedOf(
            page.getByText(label),
          );
          expect(fontSize, `${label} size`).toBeCloseTo(
            denseSizes[index] ?? 0,
            1,
          );
          expect(lineHeight, `${label} line height`).toBeCloseTo(
            fontSize * (denseLineHeights[index] ?? 0),
            1,
          );
          expect(fontWeight, `${label} weight`).toBe(
            index === 0 ? "600" : "500",
          );
        }
      });
    }
  }

  test("scales only the wrapper that has the attribute", async ({
    mount,
    page,
  }) => {
    await page.setViewportSize({ height: 800, width: 1280 });
    await mount(
      <div>
        <div data-type-scale="marketing">
          <Heading level={1}>Inside the wrapper</Heading>
        </div>
        <Heading level={1}>Outside the wrapper</Heading>
      </div>,
    );

    const inside = await computedOf(page.getByText("Inside the wrapper"));
    const outside = await computedOf(page.getByText("Outside the wrapper"));
    expect(inside.fontSize).toBeCloseTo(48, 0);
    expect(outside.fontSize).toBeCloseTo(20, 1);
  });

  test("scales a whole page when the attribute is on the root element", async ({
    mount,
    page,
  }) => {
    await page.setViewportSize({ height: 800, width: 1280 });
    await page.evaluate(() => {
      document.documentElement.dataset.typeScale = "marketing";
    });
    await mount(<div>{typeSteps}</div>);

    const display = await computedOf(page.getByText("Display step"));
    expect(display.fontSize).toBeCloseTo(60, 0);
  });

  test("ignores a scale name it does not define", async ({ mount, page }) => {
    await page.setViewportSize({ height: 800, width: 1280 });
    await mount(<div data-type-scale="unknown">{typeSteps}</div>);

    const display = await computedOf(page.getByText("Display step"));
    expect(display.fontSize).toBeCloseTo(28, 1);
  });

  test("scales a Heading in a portal when the attribute is on the root", async ({
    mount,
    page,
  }) => {
    await page.setViewportSize({ height: 800, width: 1280 });
    await page.evaluate(() => {
      document.documentElement.dataset.typeScale = "marketing";
    });
    await mount(portalDialog);

    const heading = page.getByText("Portal heading");
    await expect(heading).toBeVisible();
    expect(await isOutsideMountRoot(heading)).toBe(true);
    expect((await computedOf(heading)).fontSize).toBeCloseTo(48, 0);
  });

  test("keeps the app scale in a portal when the attribute is on a wrapper", async ({
    mount,
    page,
  }) => {
    await page.setViewportSize({ height: 800, width: 1280 });
    await mount(<div data-type-scale="marketing">{portalDialog}</div>);

    const heading = page.getByText("Portal heading");
    await expect(heading).toBeVisible();
    expect(await isOutsideMountRoot(heading)).toBe(true);
    expect((await computedOf(heading)).fontSize).toBeCloseTo(20, 1);
  });

  test("scales an h2 inside Prose under a wrapper", async ({ mount, page }) => {
    await page.setViewportSize({ height: 800, width: 1280 });
    await mount(
      <div data-type-scale="marketing">
        <Prose>
          <h2>Prose heading</h2>
        </Prose>
      </div>,
    );

    expect(
      (await computedOf(page.getByText("Prose heading"))).fontSize,
    ).toBeCloseTo(36, 0);
  });

  test("fits a 14-character Display in a 390px column", async ({
    mount,
    page,
  }) => {
    await page.setViewportSize({ height: 800, width: 390 });
    await mount(
      <div
        data-type-scale="marketing"
        style={{ boxSizing: "border-box", padding: 20, width: 390 }}
      >
        <Display as="h2">Infrastructure</Display>
        <Display as="h2" style={{ fontSize: "3.75rem" }}>
          Infrastructure
        </Display>
      </div>,
    );

    const [fits, control] = await page
      .getByRole("heading", { level: 2 })
      .evaluateAll((nodes) =>
        nodes.map((node) => ({
          lines: Math.round(
            node.getBoundingClientRect().height /
              Number.parseFloat(getComputedStyle(node).lineHeight),
          ),
          overflow: node.scrollWidth - node.clientWidth,
        })),
      );

    expect(
      control?.overflow,
      "the max size overflows the column",
    ).toBeGreaterThan(0);
    expect(
      fits?.overflow,
      "the min size overflows the column",
    ).toBeLessThanOrEqual(0);
    expect(fits?.lines, "the word breaks across lines").toBe(1);
  });
});
