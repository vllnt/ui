import { expectRendered, test } from "../../../../playwright/ct";

import { PlanBadge } from "./plan-badge";

test.describe("PlanBadge Visual", () => {
  test("default", async ({ mount }) => {
    const component = await mount(<PlanBadge tier="growth" />);
    await expectRendered(component);
  });

  test("trial", async ({ mount }) => {
    const component = await mount(<PlanBadge state="trial" tier="starter" />);
    await expectRendered(component);
  });
});
