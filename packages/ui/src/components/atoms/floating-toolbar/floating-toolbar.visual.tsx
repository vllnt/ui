import { expect } from "@playwright/experimental-ct-react";
import { expectRendered, test } from "../../../../playwright/ct";

import { FloatingToolbar } from "./floating-toolbar";

const noop = (): void => undefined;

test.describe("FloatingToolbar Visual", () => {
  for (const material of ["glass", "solid"] as const) {
    test(`dark ${material} destructive hover keeps its text and changes its fill`, async ({ mount }) => {
      const component = await mount(
        <div className="dark relative h-[180px] w-[480px]" data-glass="on">
          <FloatingToolbar
            actions={[
              { id: "delete", label: "Delete", onActivate: noop, variant: "destructive" },
            ]}
            material={material}
            x={120}
            y={120}
          />
        </div>,
      );
      const action = component.getByRole("button", { name: "Delete" });
      await expect(action).toHaveCSS("background-color", "rgba(239, 68, 68, 0.1)");
      await expect(action).toHaveCSS("color", "rgb(252, 165, 165)");
      await action.hover();
      await expect(action).toHaveCSS("background-color", "rgba(239, 68, 68, 0.05)");
      await expect(action).toHaveCSS("color", "rgb(252, 165, 165)");
    });
  }

  test("default", async ({ mount }) => {
    const component = await mount(
      <div className="relative h-[180px] w-[480px] rounded-2xl border bg-muted/30">
        <FloatingToolbar
          actions={[
            { id: "rename", label: "Rename", onActivate: noop, variant: "primary" },
            { id: "duplicate", label: "Duplicate", onActivate: noop },
            { id: "delete", label: "Delete", onActivate: noop, variant: "destructive" },
          ]}
          x={120}
          y={120}
        />
      </div>,
    );
    await expectRendered(component);
  });
});
