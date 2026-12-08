import { expectRendered, test } from "../../../../playwright/ct";

import { SidebarToggle } from "./sidebar-toggle";

test.describe("SidebarToggle Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(<SidebarToggle onToggle={() => {}} open={false} />);
    await expectRendered(page);
  });
});
