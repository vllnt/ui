import { expect, test } from "@playwright/experimental-ct-react";

import { Quiz } from "./quiz";

test.describe("Quiz Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(
      <Quiz
        options={[{ correct: true, label: "Paris" }, { label: "London" }]}
        question="What is the capital of France?"
      />,
    );
    await expect(page).toHaveScreenshot("quiz-default.png");
  });
});
