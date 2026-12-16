import { expectRendered, test } from "../../../../playwright/ct";

import { ThinkingBlock } from "./thinking-block";

test.describe("ThinkingBlock Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(
      <ThinkingBlock thinking="The slow step is the type check, which runs twice. Run it once and share the result." />,
    );
    await expectRendered(page);
  });
});
