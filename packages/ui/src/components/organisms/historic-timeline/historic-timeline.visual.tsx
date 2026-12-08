import { expect } from "@playwright/experimental-ct-react";

import { expectRendered, test } from "../../../../playwright/ct";

import {
  type HistoricCategory,
  type HistoricEra,
  type HistoricEvent,
  type HistoricPeriod,
  HistoricTimeline,
} from "./historic-timeline";

const ERAS: HistoricEra[] = [
  { color: "amber", endYear: 476, id: "ancient", name: "Ancient", startYear: -3000 },
  { color: "emerald", endYear: 1453, id: "medieval", name: "Medieval", startYear: 476 },
  { color: "blue", endYear: 2025, id: "modern", name: "Modern", startYear: 1453 },
];

const CATEGORIES: HistoricCategory[] = [
  { color: "amber", id: "culture", label: "Culture" },
  { color: "blue", id: "science", label: "Science" },
  { color: "red", id: "conflict", label: "Conflict" },
];

const EVENTS: HistoricEvent[] = [
  { category: "culture", id: "olympics", title: "First Olympics", year: -776 },
  { category: "culture", id: "rome-founded", title: "Rome founded", year: -753 },
  { category: "conflict", id: "fall-rome", title: "Fall of Western Rome", year: 476 },
  { category: "science", id: "press", title: "Printing press", year: 1450 },
  { category: "science", id: "moon", title: "Moon landing", year: 1969 },
];

const PERIODS: HistoricPeriod[] = [
  {
    category: "conflict",
    endYear: 1453,
    id: "100yr",
    startYear: 1337,
    title: "Hundred Years' War",
  },
];

test.describe("HistoricTimeline Visual", () => {
  test("default", async ({ mount }) => {
    const component = await mount(
      <HistoricTimeline
        categories={CATEGORIES}
        endYear={2025}
        eras={ERAS}
        events={EVENTS}
        periods={PERIODS}
        startYear={-3000}
      />,
    );
    await expectRendered(component);
  });
});

test("rings the keyboard-scrollable track without event links", async ({
  mount,
  page,
}) => {
  const timeline = await mount(
    <HistoricTimeline endYear={2025} events={EVENTS} startYear={-3000} />,
  );
  const track = timeline.locator(":focus-visible");
  await page.keyboard.press("Tab");
  await expect(track).toHaveCSS("box-shadow", /4px inset/);
  await page.keyboard.press("ArrowRight");
  await expect.poll(() => track.evaluate((element) => element.scrollLeft))
    .toBeGreaterThan(0);
});

const dateWindows = [
  { name: "linked endpoints", years: [0, 476, 1450, 1608, 1850] },
  { name: "tight window", years: [0, 476, 1450, 1608, 1665, 1800] },
];

for (const { name, years } of dateWindows) {
  for (const width of [320, 390, 768, 1280]) {
    test(`${name}: preserves date gaps and contains endpoint rings at ${width}px`, async ({
      mount,
      page,
    }) => {
      await page.setViewportSize({ height: 720, width });
      const startYear = years[0]!;
      const endYear = years.at(-1)!;
      const timeline = await mount(
        <div className="px-4">
          <HistoricTimeline
            endYear={endYear}
            events={years.map((year) => ({
              href: year === startYear || year === endYear ? `#event-${year}` : undefined,
              id: `event-${year}`,
              title: `Event ${year}`,
              year,
            }))}
            startYear={startYear}
          />
        </div>,
      ).then((wrapper) => wrapper.getByRole("region"));

      const { dates, mainWidth } = await timeline.evaluate((element) => ({
        dates: [...element.querySelectorAll("[data-event-year] p:last-child")].map(
          (label) => {
            const range = document.createRange();
            range.selectNodeContents(label);
            const { left, right, width: glyphWidth } = range.getBoundingClientRect();
            return { glyphWidth, left, right };
          },
        ),
        mainWidth: element.clientWidth,
      }));

      expect(dates).toHaveLength(years.length);
      for (let i = 1; i < dates.length; i++) {
        const previous = dates[i - 1]!;
        const current = dates[i]!;
        // Main centers each label at its year on a track as wide as the region.
        const mainGap =
          ((years[i]! - years[i - 1]!) / (endYear - startYear)) * mainWidth -
          (previous.glyphWidth + current.glyphWidth) / 2;
        expect.soft(current.left - previous.right, `${years[i - 1]}–${years[i]} CE gap`)
          .toBeGreaterThanOrEqual(mainGap - 0.5);
      }

      const bounds = (await timeline.boundingBox())!;
      for (const year of [startYear, endYear]) {
        await page.keyboard.press("Tab");
        const link = timeline.getByRole("link", { name: `Event ${year}` });
        await expect(link).toBeFocused();
        await expect(link).toHaveCSS("box-shadow", /4px/);
        const box = (await link.boundingBox())!;
        expect.soft(box.x - 4).toBeGreaterThanOrEqual(bounds.x + 1 - 0.5);
        expect.soft(box.x + box.width + 4)
          .toBeLessThanOrEqual(bounds.x + bounds.width - 1 + 0.5);
      }
    });
  }
}
