import { expectRendered, test } from "../../../../playwright/ct";

import { PasswordInput } from "./password-input";

test.describe("PasswordInput Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(
      <div className="w-80 p-6">
        <PasswordInput placeholder="Enter password" value="super-secret" />
      </div>,
    );

    await expectRendered(page);
  });
});
