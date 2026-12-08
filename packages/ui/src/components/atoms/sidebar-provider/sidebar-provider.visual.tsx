import { expectRendered, test } from "../../../../playwright/ct";

import { SidebarProvider } from "./sidebar-provider";

test.describe("SidebarProvider Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(<SidebarProvider>Test</SidebarProvider>);
    await expectRendered(page);
  });
});
