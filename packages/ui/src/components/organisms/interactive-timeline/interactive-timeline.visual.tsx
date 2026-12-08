import { expect } from "@playwright/experimental-ct-react";
import { expectRendered, test } from "../../../../playwright/ct";

import {
  InteractiveTimeline,
  InteractiveTimelineFilter,
  InteractiveTimelineToday,
  InteractiveTimelineToolbar,
  InteractiveTimelineZoomIn,
  InteractiveTimelineZoomOut,
} from "./interactive-timeline";

const TRACKS = [
  { color: "blue" as const, id: "release", label: "Releases" },
  { color: "red" as const, id: "incident", label: "Incidents" },
  { color: "emerald" as const, id: "feature", label: "Features" },
];

const CATEGORIES = [
  { color: "blue" as const, id: "release", label: "Release" },
  { color: "red" as const, id: "incident", label: "Incident" },
  { color: "emerald" as const, id: "feature", label: "Feature" },
];

const EVENTS = [
  {
    category: "release",
    id: "v1",
    startDate: new Date("2024-06-01"),
    title: "v1.0",
    track: "release",
  },
  {
    category: "release",
    id: "v2",
    startDate: new Date("2024-12-15"),
    title: "v2.0",
    track: "release",
  },
  {
    category: "incident",
    endDate: new Date("2024-08-12"),
    id: "incident-1",
    startDate: new Date("2024-08-10"),
    title: "Outage",
    track: "incident",
  },
  {
    category: "feature",
    endDate: new Date("2024-10-20"),
    id: "search",
    startDate: new Date("2024-09-01"),
    title: "Global search",
    track: "feature",
  },
];

const TIMELINE_START = new Date("2024-01-01");
const TIMELINE_END = new Date("2025-01-01");

test.describe("InteractiveTimeline Visual", () => {
  test("default", async ({ mount }) => {
    const component = await mount(
      <InteractiveTimeline
        categories={CATEGORIES}
        endDate={TIMELINE_END}
        events={EVENTS}
        startDate={TIMELINE_START}
        tracks={TRACKS}
      >
        <InteractiveTimelineToolbar>
          <InteractiveTimelineZoomIn />
          <InteractiveTimelineZoomOut />
          <InteractiveTimelineToday />
          <InteractiveTimelineFilter categories={CATEGORIES} />
        </InteractiveTimelineToolbar>
      </InteractiveTimeline>,
    );
    await expectRendered(component);
  });
});

const AXIS_LABEL_CASES = [
  { locale: "en-US", width: 800 },
  { locale: "pt-BR", width: 800 },
  { locale: "ru-RU", width: 1280 },
  { locale: "vi-VN", width: 1280 },
  { locale: "ko-KR", width: 1280 },
];

for (const { locale, width } of AXIS_LABEL_CASES) {
  test.describe(`InteractiveTimeline axis labels in ${locale} at ${String(width)} px`, () => {
    test.use({ locale, viewport: { height: 600, width } });

    test("keeps the first and last labels whole inside the axis", async ({
      mount,
    }) => {
      const component = await mount(
        <InteractiveTimeline
          categories={CATEGORIES}
          endDate={TIMELINE_END}
          events={EVENTS}
          startDate={TIMELINE_START}
          tracks={TRACKS}
        >
          <InteractiveTimelineToolbar>
            <InteractiveTimelineZoomIn />
            <InteractiveTimelineZoomOut />
            <InteractiveTimelineToday />
            <InteractiveTimelineFilter categories={CATEGORIES} />
          </InteractiveTimelineToolbar>
        </InteractiveTimeline>,
      );
      const axis = await component.locator("[data-start]").boundingBox();
      const labels = await component
        .locator("[data-start] > span")
        .evaluateAll((spans) =>
          spans.map((span) => {
            const box = span.getBoundingClientRect();
            return { left: box.left, right: box.right };
          }),
        );
      expect(axis).not.toBeNull();
      expect(labels.length).toBeGreaterThan(1);
      const left = axis?.x ?? 0;
      const right = left + (axis?.width ?? 0);
      expect(labels[0]?.left).toBeGreaterThanOrEqual(left);
      expect(labels.at(-1)?.right).toBeLessThanOrEqual(right);
      const overlaps = labels
        .slice(1)
        .filter((label, index) => label.left < (labels[index]?.right ?? 0));
      expect(overlaps).toEqual([]);
    });
  });
}
