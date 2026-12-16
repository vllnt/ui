import { expectRendered, test } from "../../../../playwright/ct";

import { KeyConcept } from "./key-concept";

test.describe("KeyConcept Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(<KeyConcept term="Component">Test</KeyConcept>);
    await expectRendered(page);
  });
});
