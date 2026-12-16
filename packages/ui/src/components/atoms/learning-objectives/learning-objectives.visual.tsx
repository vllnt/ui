import { expectRendered, test } from "../../../../playwright/ct";

import { LearningObjectives } from "./learning-objectives";

test.describe("LearningObjectives Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(<LearningObjectives objectives={["example"]} />);
    await expectRendered(page);
  });
});
