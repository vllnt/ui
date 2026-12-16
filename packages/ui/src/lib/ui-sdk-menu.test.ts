import { describe, expect, it, vi } from "vitest";

import { selectChecked } from "./ui-sdk-menu";

function pressOnCheckboxItem() {
  const item = document.createElement("div");
  item.setAttribute("role", "menuitemcheckbox");
  document.body.append(item);
  const press = new MouseEvent("click", { bubbles: true });
  item.dispatchEvent(press);

  return { item, press };
}

describe("selectChecked", () => {
  it("runs onSelect on the item for a press", () => {
    const { item, press } = pressOnCheckboxItem();
    const onSelect = vi.fn<(event: Event) => void>();

    selectChecked({ event: press, reason: "item-press" }, onSelect);

    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect.mock.calls[0]?.[0].target).toBe(item);
  });

  it("runs no onSelect for a change ui-sdk reports as imperative", () => {
    const { press } = pressOnCheckboxItem();
    const onSelect = vi.fn<(event: Event) => void>();

    selectChecked({ event: press, reason: "imperative" }, onSelect);
    selectChecked({ event: undefined, reason: "imperative" }, onSelect);

    expect(onSelect).not.toHaveBeenCalled();
  });
});
