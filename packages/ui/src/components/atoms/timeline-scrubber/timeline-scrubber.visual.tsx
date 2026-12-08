import { expectRendered, test } from "../../../../playwright/ct";

import { TimelineScrubberPreview } from "./timeline-scrubber.visual.fixture";

test.describe("TimelineScrubber Visual", () => {
  test("default", async ({ mount }) => {
    const component = await mount(<TimelineScrubberPreview />);
    await expectRendered(component);
  });
});
