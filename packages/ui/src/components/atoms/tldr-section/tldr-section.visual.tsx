import { expectRendered, test } from "../../../../playwright/ct";

import { TLDRSection } from "./tldr-section";

test.describe("TLDRSection Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(<TLDRSection label="TL;DR">Test</TLDRSection>);
    await expectRendered(page);
  });
});
