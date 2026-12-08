import { expectRendered, test } from "../../../../playwright/ct";

import { RunTimelinePreview } from "./run-timeline.visual.fixture";

test.describe("RunTimeline Visual", () => {
  test("default", async ({ mount }) => {
    const component = await mount(<RunTimelinePreview />);
    await expectRendered(component);
  });
});
