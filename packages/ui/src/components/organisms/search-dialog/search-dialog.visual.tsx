import { expect } from "@playwright/experimental-ct-react";

import { expectRendered, test } from "../../../../playwright/ct";

import { SearchDialog } from "./search-dialog";

test.describe("SearchDialog Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(
      <SearchDialog
        items={[{ id: "button", title: "Button" }]}
        onSelect={() => {}}
      />,
    );
    await expectRendered(page);
  });
});

test("rings the input and keyboard-focused scope tabs", async ({
  mount,
  page,
}) => {
  await mount(
    <SearchDialog
      docsSearch={async () => []}
      items={[
        { id: "button", title: "Button" },
        { id: "tabs", title: "Tabs" },
      ]}
      onSelect={() => {}}
    />,
  );

  const trigger = page.getByRole("button", { name: /search/i });
  await page.keyboard.press("Tab");
  await expect(trigger).toBeFocused();
  await expect(trigger).toHaveCSS("box-shadow", /4px/);
  await trigger.press("Enter");

  const search = page.getByRole("combobox", { name: "Search" });
  await expect(search).toBeFocused();
  await expect(search).toHaveCSS("box-shadow", /4px inset/);

  await search.press("ArrowDown");
  const active = page.getByRole("option", { selected: true });
  await expect(active).toHaveAttribute("data-selected", "true");
  await expect(search).toHaveAttribute("aria-activedescendant", /.+/);
  await expect(active).toHaveAttribute(
    "id",
    (await search.getAttribute("aria-activedescendant")) ?? "",
  );
  await expect(active).not.toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await expect(search).toBeFocused();

  await page.keyboard.press("Tab");
  for (const name of ["Components", "Docs", "Everything"]) {
    const tab = page.getByRole("tab", { name });
    await expect(tab).toBeFocused();
    await expect(tab).toHaveCSS("box-shadow", /4px/);
    await page.keyboard.press("ArrowRight");
  }

  const docs = page.getByRole("tab", { name: "Docs" });
  await docs.click();
  await expect(docs).toBeFocused();
  await expect(docs).toHaveCSS("box-shadow", "none");
});
