import { expect } from "@playwright/experimental-ct-react";
import type { CSSProperties } from "react";

import { test } from "../../../../playwright/ct";

import { Heading } from "./heading";

test("Heading exposes its rank and name with an independent, themeable scale", async ({ mount }) => {
  const tokens: CSSProperties & Record<`--${string}`, string> = {
    "--font-size-h1": "32px",
    "--font-size-h3": "18px",
    "--line-height-h1": "36px",
    "--line-height-h3": "24px",
  };
  const component = await mount(
    <div style={tokens}>
      <Heading level={3}>Standard subsection</Heading>
      <Heading level={3} size={1}>Prominent subsection</Heading>
    </div>,
  );

  const standard = component.getByRole("heading", { level: 3, name: "Standard subsection" });
  const prominent = component.getByRole("heading", { level: 3, name: "Prominent subsection" });
  await expect(standard).toHaveCSS("font-size", "18px");
  await expect(standard).toHaveCSS("line-height", "24px");
  await expect(prominent).toHaveCSS("font-size", "32px");
  await expect(prominent).toHaveCSS("line-height", "36px");
});
