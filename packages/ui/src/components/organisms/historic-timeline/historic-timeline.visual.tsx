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
  if (!titleBox || !dateBox) throw new Error("Expected a visible title and date");
  expect(titleBox.height).toBeGreaterThan(16);
  expect(titleBox.y + titleBox.height).toBeLessThanOrEqual(dateBox.y);
});

test("paints the focus ring over highlighted endpoint titles at 390px", async ({
  mount,
  page,
}) => {
  await page.setViewportSize({ height: 720, width: 390 });
  const timeline = await mount(
    <HistoricTimeline
      endYear={100}
      events={focusEvents.map((event) => ({
        ...event,
        title: <mark>{event.title}</mark>,
      }))}
      startYear={0}
      style={{ "--ring": "0.6 0 0" } as CSSProperties}
    />,
  );
  const track = timeline.locator("[data-event-year]").first().locator("..");
  const bounds = await track.boundingBox();
  if (!bounds) throw new Error("Expected a visible track");

  for (const event of focusEvents) {
    const link = timeline.getByRole("link", { name: event.title });
    await page.keyboard.press("Tab");
    await expect(link).toBeFocused();
    if (event.year === 50) continue;

    const title = await link.locator("mark").boundingBox();
    if (!title) throw new Error("Expected a visible highlighted title");

    // Sample the second pixel of the 2px outer stroke where it crosses the mark.
    const clip = {
      x: event.year === 0 ? bounds.x + 1 : bounds.x + bounds.width - 2,
      y: Math.floor(title.y + title.height / 2),
      width: 1,
      height: 1,
    };
    expect(clip.x).toBeGreaterThanOrEqual(title.x);
    expect(clip.x).toBeLessThan(title.x + title.width);
    const screenshot = await page.screenshot({ clip, scale: "css" });
    const pixel = await page.evaluate(async (base64) => {
      const image = new Image();
      image.src = `data:image/png;base64,${base64}`;
      await image.decode();
      const context = document.createElement("canvas").getContext("2d");
      if (!context) throw new Error("Expected a 2D canvas context");
      context.drawImage(image, 0, 0);
      return Array.from(context.getImageData(0, 0, 1, 1).data);
    }, screenshot.toString("base64"));
    expect.soft(pixel, event.title).toEqual([128, 128, 128, 255]);
  }
});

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
