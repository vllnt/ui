import { expectRendered, test } from "../../../../playwright/ct";

import { CreditBadge } from "./credit-badge";

test.describe("CreditBadge Visual", () => {
  test("healthy", async ({ mount }) => {
    const component = await mount(
      <CreditBadge amount="128 credits" status="healthy" />,
    );
    await expectRendered(component);
  });

  test("overdue", async ({ mount }) => {
    const component = await mount(<CreditBadge amount="-$42" status="overdue" />);
    await expectRendered(component);
  });
});
