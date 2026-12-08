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

test("preserves date spacing and contains both endpoint rings at 390px", async ({
  mount,
  page,
}) => {
  await page.setViewportSize({ height: 720, width: 390 });
  await mount(
    <HistoricTimeline
      categories={[]}
      endYear={1800}
      eras={[]}
      events={[
        { href: "#first", id: "first", title: "First event", year: 0 },
        { id: "press", title: "Printing press", year: 1450 },
        { id: "telescope", title: "Telescope", year: 1608 },
        { href: "#last", id: "last", title: "Last event", year: 1800 },
      ]}
      startYear={0}
    />,
  );
  const timeline = page.getByRole("region");
  const bounds = await timeline.boundingBox();
  if (!bounds) throw new Error("Expected a visible timeline");
  const press = await timeline.getByText("1450 CE", { exact: true }).boundingBox();
  const telescope = await timeline.getByText("1608 CE", { exact: true }).boundingBox();
  if (!press || !telescope) throw new Error("Expected both interior date labels");

  // Interior labels follow their marker spacing across the track, as on main.
  const trackWidth = await timeline.evaluate((element) => element.clientWidth);
  expect.soft(telescope.x - press.x).toBeCloseTo((trackWidth * 158) / 1800, 0);

  for (const name of ["First event", "Last event"]) {
    await page.keyboard.press("Tab");
    const link = timeline.getByRole("link", { name });
    await expect(link).toBeFocused();
    await expect(link).toHaveCSS("box-shadow", /4px/);
    const box = await link.boundingBox();
    if (!box) throw new Error("Expected a visible event link");

    expect.soft(box.x - 4).toBeGreaterThan(bounds.x);
    expect.soft(box.x + box.width + 4).toBeLessThan(bounds.x + bounds.width);
  }
});
