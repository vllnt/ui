import { createRequire } from "node:module";

import { expect } from "@playwright/experimental-ct-react";
import { test } from "../../playwright/ct";
import type { Page } from "playwright/test";

import { Display } from "./atoms/display/display";
import { Heading } from "./atoms/heading/heading";
import { Prose } from "./atoms/prose/prose";
import { Text } from "./atoms/text/text";

// axe-core is an explicit devDependency; resolve its bundle location
// hoist/version-agnostically and inject it into the mounted page.
const axeScriptPath = createRequire(import.meta.url).resolve(
  "axe-core/axe.min.js",
);

// Rules that assume a full-page/landmark scaffold — noise when scanning a single
// mounted component in isolation. Structural + ARIA rules stay on. (axe 4.x does
// not compute contrast on oklch() colors — contrast is verified below via a
// canvas-based sRGB readback instead.)
const disabledRules = [
  "bypass",
  "document-title",
  "html-has-lang",
  "html-lang-valid",
  "landmark-one-main",
  "meta-viewport",
  "page-has-heading-one",
  "region",
];

type Audit = {
  contrasts: { ratio: number; text: string }[];
  violations: string[];
};

async function audit(page: Page): Promise<Audit> {
  await page.addScriptTag({ path: axeScriptPath });
  return page.evaluate(async (rules) => {
    const toRgb = (color: string): [number, number, number] => {
      const canvas = document.createElement("canvas");
      const context = canvas.getContext("2d");
      if (!context) {
        return [0, 0, 0];
      }
      context.fillStyle = color;
      context.fillRect(0, 0, 1, 1);
      // One pixel always holds four channels, so the fallbacks never apply.
      const { data } = context.getImageData(0, 0, 1, 1);
      return [data[0] ?? 0, data[1] ?? 0, data[2] ?? 0];
    };
    const luminance = ([red, green, blue]: [
      number,
      number,
      number,
    ]): number => {
      const channel = (value: number): number => {
        const v = value / 255;
        return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
      };
      return (
        0.2126 * channel(red) + 0.7152 * channel(green) + 0.0722 * channel(blue)
      );
    };
    const backgroundOf = (element: Element): string => {
      let node: Element | null = element;
      while (node) {
        const background = getComputedStyle(node).backgroundColor;
        if (background && background !== "rgba(0, 0, 0, 0)") {
          return background;
        }
        node = node.parentElement;
      }
      return "rgb(255, 255, 255)";
    };
    const contrast = (element: Element): number => {
      const foreground = luminance(toRgb(getComputedStyle(element).color));
      const background = luminance(toRgb(backgroundOf(element)));
      const [high, low] =
        foreground > background
          ? [foreground, background]
          : [background, foreground];
      return (high + 0.05) / (low + 0.05);
    };

    const options = {
      rules: Object.fromEntries(rules.map((id) => [id, { enabled: false }])),
    };
    const result = await window.axe.run(document.body, options);
    return {
      contrasts: [...document.querySelectorAll("p, h1, h2, h3, h4, li")].map(
        (element) => ({
          ratio: Math.round(contrast(element) * 100) / 100,
          text: (element.textContent ?? "").slice(0, 24),
        }),
      ),
      violations: result.violations.map((entry) => entry.id),
    };
  }, disabledRules);
}

const sample = (
  <div className="bg-background p-4 text-foreground">
    <Heading level={1}>Foundation typography</Heading>
    <Text size="lead">A lead paragraph introducing the section.</Text>
    <Heading level={2} size={3}>
      A subsection
    </Heading>
    <Text>Standard body copy with comfortable rhythm.</Text>
    <Text size="caption" tone="muted">
      Muted caption metadata line.
    </Text>
    <Display as="h2">Hero display</Display>
    <Prose>
      <h3>Nested article heading</h3>
      <p>A long-form paragraph inside the prose wrapper.</p>
      <ul>
        <li>First point</li>
        <li>Second point</li>
      </ul>
    </Prose>
  </div>
);

test.describe("Typography accessibility (#465)", () => {
  test("no axe violations + AA contrast in light mode", async ({
    mount,
    page,
  }) => {
    await mount(sample);
    const { contrasts, violations } = await audit(page);

    expect(violations, `axe violations: ${violations.join(", ")}`).toEqual([]);
    for (const { ratio, text } of contrasts) {
      expect(ratio, `contrast of "${text}"`).toBeGreaterThanOrEqual(4.5);
    }
  });

  test("no axe violations + AA contrast in dark mode", async ({
    mount,
    page,
  }) => {
    await page.evaluate(() => {
      document.documentElement.classList.add("dark");
    });
    await mount(sample);
    const { contrasts, violations } = await audit(page);

    expect(violations, `axe violations: ${violations.join(", ")}`).toEqual([]);
    for (const { ratio, text } of contrasts) {
      expect(ratio, `contrast of "${text}"`).toBeGreaterThanOrEqual(4.5);
    }
  });
});

const heroSizes = { 1280: 60, 390: 36 } as const;

test.describe("Typography accessibility on the marketing scale", () => {
  for (const mode of ["light", "dark"] as const) {
    for (const width of [390, 1280] as const) {
      test(`no axe violations + AA contrast at ${width}px in ${mode} mode`, async ({
        mount,
        page,
      }) => {
        await page.setViewportSize({ height: 800, width });
        if (mode === "dark") {
          await page.evaluate(() => {
            document.documentElement.classList.add("dark");
          });
        }
        await mount(<div data-type-scale="marketing">{sample}</div>);

        const hero = await page
          .getByText("Hero display")
          .evaluate((node) =>
            Number.parseFloat(getComputedStyle(node).fontSize),
          );
        expect(hero, "the marketing scale is not active").toBeCloseTo(
          heroSizes[width],
          0,
        );

        const { contrasts, violations } = await audit(page);

        expect(violations, `axe violations: ${violations.join(", ")}`).toEqual(
          [],
        );
        for (const { ratio, text } of contrasts) {
          expect(ratio, `contrast of "${text}"`).toBeGreaterThanOrEqual(4.5);
        }
      });
    }
  }
});
