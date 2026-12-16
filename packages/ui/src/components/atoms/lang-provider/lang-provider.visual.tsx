import { expect } from "@playwright/experimental-ct-react";

import { test } from "../../../../playwright/ct";

import { LangProvider } from "./lang-provider";

test.describe("LangProvider Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(<LangProvider defaultLanguage="fr" />);

    await expect(page.locator("html")).toHaveAttribute("lang", "fr");
  });
});
