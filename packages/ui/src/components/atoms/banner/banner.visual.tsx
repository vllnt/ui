import { expectRendered, test } from "../../../../playwright/ct";

import { Banner, BannerAction } from "./banner";

test.describe("Banner Visual", () => {
  test("default", async ({ mount }) => {
    const component = await mount(<Banner>Your trial expires in 3 days.</Banner>);
    await expectRendered(component);
  });

  test("variant-warning", async ({ mount }) => {
    const component = await mount(
      <Banner variant="warning">
        Scheduled maintenance tonight at 11pm UTC.
      </Banner>,
    );
    await expectRendered(component);
  });

  test("variant-success", async ({ mount }) => {
    const component = await mount(
      <Banner variant="success">Your account has been upgraded!</Banner>,
    );
    await expectRendered(component);
  });

  test("variant-destructive", async ({ mount }) => {
    const component = await mount(
      <Banner variant="destructive">Payment failed. Update billing info.</Banner>,
    );
    await expectRendered(component);
  });

  test("with-action", async ({ mount }) => {
    const component = await mount(
      <Banner dismissible variant="warning">
        Your trial expires in 3 days.
        <BannerAction>Upgrade now</BannerAction>
      </Banner>,
    );
    await expectRendered(component);
  });
});
