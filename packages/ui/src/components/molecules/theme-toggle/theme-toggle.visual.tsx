import { expectRendered, test } from "../../../../playwright/ct";

import { ThemeToggle } from "./theme-toggle";

test.describe("ThemeToggle Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(
      <ThemeToggle
        dict={{
          theme: {
            dark: "Dark",
            light: "Light",
            system: "System",
            toggle_theme: "Toggle theme",
          },
        }}
      />,
    );
    await expectRendered(page);
  });
});
