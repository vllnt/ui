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

test("rings a scrollable listbox reached by Tab", async ({ mount, page }) => {
  const manyOptions = Array.from({ length: 60 }, (_, index) => ({
    label: `Option ${index + 1}`,
    value: `option-${index + 1}`,
  }));
  await mount(
    <SearchDialog
      items={manyOptions.map(({ label, value }) => ({
        id: value,
        title: label,
      }))}
      onSelect={() => {}}
    />,
  );

  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("combobox", { name: "Search" })).toBeFocused();

  const listbox = page.getByRole("listbox");
  expect(
    await listbox.evaluate((list) => list.scrollHeight > list.clientHeight),
  ).toBe(true);
  await page.keyboard.press("Tab");
  await expect(listbox).toBeFocused();
  await expect(listbox).toHaveCSS("box-shadow", /4px inset/);
});

test("rings Close on keyboard focus and clears it on pointer press", async ({
  mount,
  page,
}) => {
  await mount(
    <SearchDialog
      items={[{ id: "button", title: "Button" }]}
      onSelect={() => {}}
    />,
  );
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("combobox", { name: "Search" })).toBeFocused();

  const close = page.getByRole("button", { name: "Close", exact: true });
  await page.keyboard.press("Tab");
  await expect(close).toBeFocused();
  await expect(close).toHaveCSS("box-shadow", /4px/);

  await page.getByRole("combobox", { name: "Search" }).click();
  await close.hover();
  await page.mouse.down();
  try {
    await expect(close).toBeFocused();
    await expect(close).toHaveCSS("box-shadow", "none");
  } finally {
    await page.mouse.up();
  }
});

test("keeps the search field and its focus ring clear of Close", async ({
  mount,
  page,
}) => {
  await mount(
    <SearchDialog
      items={[{ id: "button", title: "Button" }]}
      onSelect={() => {}}
    />,
  );
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  const input = page.getByRole("combobox", { name: "Search" });
  const dialog = page.getByRole("dialog");
  await expect(input).toBeFocused();
  await expect(input).toHaveCSS("box-shadow", /4px inset/);
  await dialog.evaluate(async (element) => {
    await Promise.all(
      element.getAnimations().map((animation) => animation.finished),
    );
  });

  const close = page.getByRole("button", { name: "Close", exact: true });
  const fieldRight = await input.evaluate(
    (element) => element.getBoundingClientRect().right,
  );
  const closeLeft = await close.evaluate(
    (element) => element.getBoundingClientRect().left,
  );
  expect(closeLeft - fieldRight).toBeGreaterThanOrEqual(4);
});
