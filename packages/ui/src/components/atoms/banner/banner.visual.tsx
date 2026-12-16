import { expect } from "@playwright/experimental-ct-react";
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

  test("variant-neutral", async ({ mount }) => {
    const component = await mount(
      <Banner variant="neutral">No reading yet for this service.</Banner>,
    );
    await expectRendered(component);
  });

  test("layout-bar draws only a bottom edge, layout-card draws all four", async ({
    mount,
  }) => {
    const bar = await mount(<Banner variant="warning">Maintenance.</Banner>);
    await expectRendered(bar);
    await expect(bar).toHaveCSS("border-top-width", "0px");
    await expect(bar).toHaveCSS("border-bottom-width", "1px");
    await expect(bar).toHaveCSS("border-top-left-radius", "0px");
    await bar.unmount();

    const card = await mount(
      <Banner layout="card" variant="warning">
        Maintenance.
      </Banner>,
    );
    await expectRendered(card);
    for (const side of ["top", "right", "bottom", "left"]) {
      await expect(card).toHaveCSS(`border-${side}-width`, "1px");
    }
    await expect(card).not.toHaveCSS("border-top-left-radius", "0px");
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
