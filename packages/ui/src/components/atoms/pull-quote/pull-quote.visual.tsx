import { expect } from "@playwright/experimental-ct-react";
import { expectRendered, test } from "../../../../playwright/ct";

import { PullQuote } from "./pull-quote";

const quote = "A good design system is the one your team forgets they use.";
const cite = "Ada Lovelace, Notes on the Engine";

test.describe("PullQuote Visual", () => {
  test("default", async ({ mount }) => {
    const component = await mount(<PullQuote cite={cite}>{quote}</PullQuote>);
    await expectRendered(component);
  });

  test("size-lg", async ({ mount }) => {
    const component = await mount(
      <PullQuote cite={cite} size="lg">
        {quote}
      </PullQuote>,
    );
    await expectRendered(component);
  });

  test("without-cite", async ({ mount }) => {
    const component = await mount(<PullQuote>{quote}</PullQuote>);
    await expectRendered(component);
  });

  test("mobile 390", async ({ mount, page }) => {
    const errors: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error") {
        errors.push(message.text());
      }
    });
    page.on("pageerror", (error) => {
      errors.push(String(error));
    });
    await page.setViewportSize({ height: 844, width: 390 });
    await mount(
      <PullQuote cite={cite} size="lg">
        {quote}
      </PullQuote>,
    );
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
    await expectRendered(page);
    expect(errors).toEqual([]);
  });
});
