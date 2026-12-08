import { expect } from "@playwright/experimental-ct-react";

import { expectRendered, test } from "../../../../playwright/ct";

import { MultiSelect } from "./multi-select";

const options = [
  { label: "React", value: "react" },
  { label: "Vue", value: "vue" },
  { label: "Svelte", value: "svelte" },
];

test.describe("MultiSelect Visual", () => {
  test("selected values", async ({ mount, page }) => {
    await mount(
      <div className="w-80 p-6">
        <MultiSelect defaultValue={["react", "vue"]} options={options} />
      </div>,
    );

    await expectRendered(page);
  });
});

test("rings the searchable input and highlights the active option", async ({
  mount,
  page,
}) => {
  await mount(
    <div className="w-80 p-6">
      <MultiSelect options={options} searchable />
    </div>,
  );

  await page.keyboard.press("Tab");
  const trigger = page.locator('button[role="combobox"]');
  await expect(trigger).toBeFocused();
  await expect(trigger).toHaveCSS("box-shadow", /4px/);
  await trigger.press("ArrowDown");

  const search = page.getByRole("combobox", { name: "Search options" });
  await expect(search).toBeFocused();
  await expect(search).toHaveCSS("box-shadow", /4px inset/);
  await search.press("ArrowDown");
  await expect(search).toHaveAttribute("aria-activedescendant", /.+/);
  const active = page
    .getByRole("option")
    .and(page.locator('[data-selected="true"]'));
  await expect(active).toHaveAttribute(
    "id",
    (await search.getAttribute("aria-activedescendant")) ?? "",
  );
  await expect(active).not.toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await expect(search).toBeFocused();
});

test("rings a scrollable listbox reached by Tab", async ({ mount, page }) => {
  const manyOptions = Array.from({ length: 60 }, (_, index) => ({
    label: `Option ${index + 1}`,
    value: `option-${index + 1}`,
  }));
  await mount(<MultiSelect options={manyOptions} searchable />);

  await page.keyboard.press("Tab");
  await page.keyboard.press("ArrowDown");
  await expect(
    page.getByRole("combobox", { name: "Search options" }),
  ).toBeFocused();

  const listbox = page.getByRole("listbox");
  expect(
    await listbox.evaluate((list) => list.scrollHeight > list.clientHeight),
  ).toBe(true);
  await page.keyboard.press("Tab");
  await expect(listbox).toBeFocused();
  await expect(listbox).toHaveCSS("box-shadow", /4px inset/);
});
