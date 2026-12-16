import { expectRendered, test } from "../../../../playwright/ct";

import { SidebarProvider } from "../../atoms/sidebar-provider/sidebar-provider";
import { NavbarSaas } from "./navbar-saas";

test.describe("NavbarSaas Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(
      <SidebarProvider>
        <NavbarSaas
          brand="Acme Inc"
          navItems={[
            { href: "/", title: "Home" },
            { href: "/docs", title: "Docs" },
            { href: "/blog", title: "Blog" },
          ]}
        />
      </SidebarProvider>,
    );
    await expectRendered(page);
  });
});
