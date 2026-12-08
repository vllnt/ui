import { expectRendered, test } from "../../../../playwright/ct";

import { Badge } from "./badge";

test.describe("Badge Visual", () => {
  test("default", async ({ mount }) => {
    const component = await mount(<Badge>Test</Badge>);
    await expectRendered(component);
  });

  test("variant-destructive", async ({ mount }) => {
    const component = await mount(<Badge variant="destructive">Test</Badge>);
    await expectRendered(component);
  });

  test("variant-outline", async ({ mount }) => {
    const component = await mount(<Badge variant="outline">Test</Badge>);
    await expectRendered(component);
  });

  test("variant-secondary", async ({ mount }) => {
    const component = await mount(<Badge variant="secondary">Test</Badge>);
    await expectRendered(component);
  });
});
