import { expectRendered, test } from "../../../../playwright/ct";

import { TutorialMDX } from "./tutorial-mdx";

test.describe("TutorialMDX Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(
      <TutorialMDX
        content={
          "# Advanced React Patterns\n\nLearn about compound components and custom hooks."
        }
      />,
    );
    await expectRendered(page);
  });
});
