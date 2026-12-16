import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { createMenuParts, type MenuLook } from "./ui-sdk-menu";

type LookInput = Parameters<typeof createMenuParts>[1];

/** Every look key but `popup`, each set to `undefined`. */
const UNDEFINED_LOOK = {
  check: undefined,
  checkable: undefined,
  chevron: undefined,
  item: undefined,
  label: undefined,
  labelledByTrigger: undefined,
  radio: undefined,
  shortcut: undefined,
  subTrigger: undefined,
} satisfies Record<Exclude<keyof MenuLook, "popup">, undefined>;

/**
 * Renders an open menu with every part that wears the look, and returns its
 * markup with the generated ids removed, so two renders compare equal.
 */
function menuMarkup(look: LookInput): string {
  const Parts = createMenuParts("Look", look);
  render(
    <Parts.Root defaultOpen>
      <Parts.Portal>
        <Parts.Popup>
          <Parts.Label>Label</Parts.Label>
          <Parts.Item>
            Item<Parts.Shortcut>⌘K</Parts.Shortcut>
          </Parts.Item>
          <Parts.CheckboxItem checked>Checkbox</Parts.CheckboxItem>
          <Parts.RadioGroup value="a">
            <Parts.RadioItem value="a">Radio</Parts.RadioItem>
          </Parts.RadioGroup>
          <Parts.Sub>
            <Parts.SubTrigger>More</Parts.SubTrigger>
          </Parts.Sub>
        </Parts.Popup>
      </Parts.Portal>
    </Parts.Root>,
  );
  const markup = document.body.innerHTML.replaceAll(
    /(id|aria-[a-z]+|for)="[^"]*"/g,
    '$1=""',
  );
  cleanup();

  return markup;
}

describe("createMenuParts", () => {
  afterEach(cleanup);

  it("keeps each default when a look key is undefined", () => {
    const plain = menuMarkup({ popup: "popup" });

    expect(plain).toContain("text-sm font-semibold");
    expect(plain).toContain("<svg");
    expect(menuMarkup({ ...UNDEFINED_LOOK, popup: "popup" })).toBe(plain);
  });
});
