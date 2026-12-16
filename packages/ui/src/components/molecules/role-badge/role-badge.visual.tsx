import { expectRendered, test } from "../../../../playwright/ct";

import { RoleBadge } from "./role-badge";

test.describe("RoleBadge Visual", () => {
  test("owner", async ({ mount }) => {
    const component = await mount(<RoleBadge accountRole="owner" />);
    await expectRendered(component);
  });

  test("billing", async ({ mount }) => {
    const component = await mount(<RoleBadge accountRole="billing" />);
    await expectRendered(component);
  });
});
