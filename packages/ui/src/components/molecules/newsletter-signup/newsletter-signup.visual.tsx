import { expectRendered, test } from "../../../../playwright/ct";

import { NewsletterSignup } from "./newsletter-signup";

const noop = (): void => {
  return;
};

test.describe("NewsletterSignup Visual", () => {
  test("idle-inline", async ({ mount }) => {
    const component = await mount(<NewsletterSignup onSubmit={noop} />);
    await expectRendered(component);
  });

  test("idle-stacked", async ({ mount }) => {
    const component = await mount(
      <NewsletterSignup onSubmit={noop} variant="stacked" />,
    );
    await expectRendered(component);
  });
});
