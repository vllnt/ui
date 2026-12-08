import { expectRendered, test } from "../../../../playwright/ct";

import { SocialFAB } from "./social-fab";

test.describe("SocialFAB Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(
      <SocialFAB
        actions={[
          { id: "1", label: "Copy Link", onClick: () => {} },
          { id: "2", label: "Bookmark", onClick: () => {} },
        ]}
        labels={{ close: "Close", share: "Share" }}
      />,
    );
    await expectRendered(page);
  });
});
