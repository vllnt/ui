import { expect } from "@playwright/experimental-ct-react";
import type { CSSProperties } from "react";

import { expectRendered, test } from "../../../../playwright/ct";

import { type HistoricEvent, HistoricTimeline } from "./historic-timeline";
import meta, { TightWindow } from "./historic-timeline.stories";

test("renders the default timeline", async ({ mount }) => {
  const timeline = await mount(<HistoricTimeline {...meta.args} />);
  await expectRendered(timeline);
});

const gapStories = [
  { args: meta.args, name: "default" },
  { args: { ...meta.args, ...TightWindow.args }, name: "tight-window" },
  ...[
    { name: "linked endpoints", years: [0, 476, 1450, 1608, 1850] },
    { name: "tight linked endpoints", years: [0, 476, 1450, 1608, 1665, 1800] },
  ].map(({ name, years }) => {
    const endYear = Math.max(...years);
    return {
      args: {
        endYear,
        events: years.map((year) => ({
          href:
            year === 0 || year === endYear
              ? `#event-${year.toString()}`
              : undefined,
          id: year.toString(),
          title: `Event ${year.toString()}`,
          year,
        })),
        startYear: 0,
      },
      name,
    };
  }),
];

/** Date text gaps measured in Chromium on main (6216b15f), in CSS pixels. */
const mainDateGaps: Record<number, Record<string, number[]>> = {
  320: {
    default: [-38.734, 4.078, -5.297, 19.297, -29.922, -18.375],
    "linked endpoints": [45.781, 114.438, -14.5, -1.5],
    "tight linked endpoints": [47.828, 118.609, -13.812, -29.859, -17.469],
    "tight-window": [118.609, -13.812],
  },
  390: {
    default: [-38.391, 14.172, 1.719, 32.859, -27.719, -13.344],
    "linked endpoints": [63.797, 151.281, -8.516, 7.656],
    "tight linked endpoints": [66.344, 156.484, -7.672, -27.641, -12.219],
    "tight-window": [156.484, -7.672],
  },
  768: {
    default: [-36.672, 68.797, 39.562, 106.125, -15.844, 13.812],
    "linked endpoints": [161.047, 350.312, 23.766, 57.094],
    "tight linked endpoints": [166.297, 361.031, 25.516, -15.688, 16.141],
    "tight-window": [361.031, 25.516],
  },
  1280: {
    default: [-34.328, 142.766, 90.812, 205.375, 0.25, 50.594],
    "linked endpoints": [292.781, 619.875, 67.484, 124.078],
    "tight linked endpoints": [301.688, 638.094, 70.438, 0.547, 54.531],
    "tight-window": [638.094, 70.438],
  },
};

for (const [width, baselines] of Object.entries(mainDateGaps)) {
  for (const { name, args } of gapStories) {
    test(`${name} preserves date gaps at ${width}px`, async ({
      mount,
      page,
    }) => {
      await page.setViewportSize({ height: 720, width: Number(width) });
      const wrapper = await mount(
        <div className="px-4" style={{ fontFamily: "Arial, sans-serif" }}>
          <HistoricTimeline {...args} />
        </div>,
      );
      await page.evaluate(async () => {
        await document.fonts.ready;
      });
      const gaps = await wrapper
        .locator("[data-event-year] p:last-child")
        .evaluateAll((labels) => {
          const range = document.createRange();
          const gaps = [];
          let previous;
          for (const label of labels) {
            range.selectNodeContents(label);
            const { left, right } = range.getBoundingClientRect();
            if (previous) {
              gaps.push({
                gap: left - previous.right,
                names: `${previous.text ?? ""} / ${label.textContent ?? ""}`,
              });
            }
            previous = { right, text: label.textContent };
          }
          return gaps;
        });
      const baseline = baselines[name];
      if (!baseline) throw new Error(`Missing main baseline for ${name}`);
      expect(gaps).toHaveLength(baseline.length);
      for (const [index, { gap, names }] of gaps.entries()) {
        const mainGap = baseline[index];
        if (mainGap === undefined) {
          throw new Error(`Missing main gap for ${names}`);
        }
        expect.soft(gap, names).toBeGreaterThanOrEqual(mainGap - 1);
      }
    });
  }
}

const focusEvents = [
  { href: "#start", id: "start", title: "Start event", year: 0 },
  { href: "#middle", id: "middle", title: "Middle event", year: 50 },
  { href: "#end", id: "end", title: "End event", year: 100 },
] satisfies HistoricEvent[];

test("keeps a wrapped linked title above its date at 390px", async ({
  mount,
  page,
}) => {
  await page.setViewportSize({ height: 720, width: 390 });
  const timeline = await mount(
    <HistoricTimeline
      endYear={100}
      events={[
        {
          href: "#wrapped",
          id: "wrapped",
          title: (
            <span className="inline-block" data-testid="wrapped-title">
              First line
              <br />
              Second line
            </span>
          ),
          year: 50,
        },
      ]}
      startYear={0}
    />,
  );

  const title = timeline.getByTestId("wrapped-title");
  const date = timeline.getByText("50 CE", { exact: true });
  const [titleBox, dateBox] = await Promise.all([
    title.boundingBox(),
    date.boundingBox(),
  ]);
  if (!titleBox || !dateBox)
    throw new Error("Expected a visible title and date");
  expect(titleBox.height).toBeGreaterThan(16);
  expect(titleBox.y + titleBox.height).toBeLessThanOrEqual(dateBox.y);
});

for (const lines of [1, 2, 3]) {
  test(`paints all four ring edges over ${lines.toString()}-line endpoint titles at 390px`, async ({
    mount,
    page,
  }) => {
    await page.setViewportSize({ height: 720, width: 390 });
    const endpoints = focusEvents.filter(({ year }) => year !== 50);
    const timeline = await mount(
      <HistoricTimeline
        endYear={100}
        events={endpoints.map((event) => ({
          ...event,
          title: (
            <mark>
              {event.title}
              {lines >= 2 && (
                <>
                  <br />
                  Second line
                </>
              )}
              {lines >= 3 && (
                <>
                  <br />
                  Third line
                </>
              )}
            </mark>
          ),
        }))}
        startYear={0}
        style={{ "--ring": "0.6 0 0" } as CSSProperties}
      />,
    );

    for (const event of endpoints) {
      const link = timeline.getByRole("link", {
        name: new RegExp(event.title),
      });
      await page.keyboard.press("Tab");
      await expect(link).toBeFocused();

      const box = await link.boundingBox();
      const mark = await link.locator("mark").boundingBox();
      if (!box || !mark) throw new Error("Expected a visible link and mark");

      // The 2px stroke sits 2px outside the link. Sample the side strokes
      // over the first line of the mark, and both horizontal strokes.
      const x = Math.floor(box.x + box.width / 2);
      const y = Math.floor(mark.y + mark.height / (2 * lines));
      const edges = [
        { edge: "left", x: Math.floor(box.x - 3), y },
        { edge: "right", x: Math.floor(box.x + box.width + 3), y },
        { edge: "top", x, y: Math.floor(box.y - 3) },
        { edge: "bottom", x, y: Math.floor(box.y + box.height + 3) },
      ];
      const outer = event.year === 0 ? edges[0] : edges[1];
      if (!outer) throw new Error("Expected the outside edge of the ring");
      expect(outer.x).toBeGreaterThanOrEqual(mark.x);
      expect(outer.x).toBeLessThan(mark.x + mark.width);

      const screenshot = await page.screenshot({ scale: "css" });
      const pixels = await page.evaluate(
        async ({ base64, edges }) => {
          const image = new Image();
          image.src = `data:image/png;base64,${base64}`;
          await image.decode();
          const canvas = document.createElement("canvas");
          canvas.width = image.width;
          canvas.height = image.height;
          const context = canvas.getContext("2d");
          if (!context) throw new Error("Expected a 2D canvas context");
          context.drawImage(image, 0, 0);
          return edges.map(({ x, y }) =>
            Array.from(context.getImageData(x, y, 1, 1).data),
          );
        },
        { base64: screenshot.toString("base64"), edges },
      );
      for (const [index, { edge }] of edges.entries()) {
        expect
          .soft(pixels[index], `${event.title} ${edge}`)
          .toEqual([128, 128, 128, 255]);
      }
    }
  });
}

for (const width of [320, 390, 768, 1280]) {
  test(`keeps keyboard focus rings inside the track at ${width.toString()}px`, async ({
    mount,
    page,
  }) => {
    await page.setViewportSize({ height: 720, width });
    const timeline = await mount(
      <HistoricTimeline endYear={100} events={focusEvents} startYear={0} />,
    );
    const track = timeline.locator("[data-event-year]").first().locator("..");

    for (const event of focusEvents) {
      const link = timeline.getByRole("link", { name: event.title });
      await page.keyboard.press("Tab");
      await expect(link).toBeFocused();
      await expect(link).toHaveCSS("box-shadow", /0px 0px 0px 4px/);

      const [bounds, box] = await Promise.all([
        track.boundingBox(),
        link.boundingBox(),
      ]);
      if (!bounds || !box) throw new Error("Expected a visible track and link");

      expect(box.x - 4, event.title).toBeGreaterThanOrEqual(bounds.x);
      expect(box.x + box.width + 4, event.title).toBeLessThanOrEqual(
        bounds.x + bounds.width,
      );
      expect(box.y - 4, event.title).toBeGreaterThanOrEqual(bounds.y);
      expect(box.y + box.height + 4, event.title).toBeLessThanOrEqual(
        bounds.y + bounds.height,
      );
    }

    await expect(track).toHaveCSS("overflow", "visible");
    await expect(timeline).toHaveCSS("overflow", "clip");
  });
}

for (const event of focusEvents) {
  test(`clicking ${event.title} focuses its link without a ring`, async ({
    mount,
    page,
  }) => {
    await page.setViewportSize({ height: 720, width: 320 });
    const timeline = await mount(
      <HistoricTimeline endYear={100} events={focusEvents} startYear={0} />,
    );
    const link = timeline.getByRole("link", { name: event.title });
    await link.click();
    await expect(link).toBeFocused();
    await expect(link).toHaveCSS("box-shadow", "none");
    await expect(link).toHaveCSS("text-decoration-line", "underline");
    await expect(page).toHaveURL(new RegExp(`${event.href}$`));
  });
}
