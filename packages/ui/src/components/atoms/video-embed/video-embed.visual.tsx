import { expectRendered, test } from "../../../../playwright/ct";

import { VideoEmbed } from "./video-embed";

test.describe("VideoEmbed Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(
      <VideoEmbed
        src="https://www.youtube.com/watch?v=example"
        title="Tutorial Video"
      />,
    );
    await expectRendered(page);
  });
});
