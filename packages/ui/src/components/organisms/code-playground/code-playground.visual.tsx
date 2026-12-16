import { expectRendered, test } from "../../../../playwright/ct";

import { CodePlayground } from "./code-playground";

test.describe("CodePlayground Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(
      <CodePlayground title="Log a greeting">
        {"const greeting = 'Hello';\nconsole.log(greeting);"}
      </CodePlayground>,
    );
    await expectRendered(page);
  });
});
