import { expect } from "@playwright/experimental-ct-react";

import { expectRendered, test } from "../../../../playwright/ct";

import { AspectRatio } from "./aspect-ratio";

test.describe("AspectRatio Visual", () => {
  test("default", async ({ mount }) => {
    const component = await mount(
      <div className="w-64">
        <AspectRatio ratio={16 / 9}>
          <p>Cover</p>
        </AspectRatio>
      </div>,
    );
    await expectRendered(component);

    const box = await component.boundingBox();
    if (!box) throw new Error("The ratio box has no layout");
    expect(box.width / box.height).toBeCloseTo(16 / 9, 1);
  });
});
