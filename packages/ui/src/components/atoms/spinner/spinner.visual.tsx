import { expectRendered, test } from "../../../../playwright/ct";

import { Spinner } from "./spinner";

test.describe("Spinner Visual", () => {
  test("default", async ({ mount, page }) => {
    await page.addStyleTag({
      content:
        "*, *::before, *::after { animation: none !important; transition: none !important; }",
    });
    const component = await mount(<Spinner />);
    await expectRendered(component);
  });
});
