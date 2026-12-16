import { expect } from "@playwright/experimental-ct-react";
import { expectRendered, test } from "../../../../playwright/ct";

import { AccessMatrix, type AccessMatrixValue } from "./access-matrix";

const subjects = [
  { description: "Manage members and billing", id: "owners", label: "Owners" },
  { description: "Edit network policy", id: "network", label: "Network team" },
  { id: "viewers", label: "Viewers" },
];

const permissions = [
  { id: "read", label: "Read" },
  { id: "write", label: "Write" },
  { id: "invite", label: "Invite" },
];

const value: AccessMatrixValue = {
  network: { invite: "denied", read: "inherited", write: "granted" },
  owners: { invite: "granted", read: "granted", write: "granted" },
  viewers: { invite: "denied", read: "granted", write: "denied" },
};

test.describe("AccessMatrix Visual", () => {
  test("grid", async ({ mount, page }) => {
    await mount(
      <AccessMatrix
        permissions={permissions}
        subjects={subjects}
        title="Team permissions"
        value={value}
      />,
    );
    await expectRendered(page);
  });

  test("grid interactive", async ({ mount, page }) => {
    const component = await mount(
      <AccessMatrix
        onChange={() => {}}
        permissions={permissions}
        subjects={subjects}
        title="Team permissions"
        value={value}
      />,
    );
    const cell = component.getByRole("button", {
      name: "Viewers, Read: Granted",
    });
    await cell.focus();
    await expectRendered(page);
    await expect(cell).toBeFocused();
  });

  test("list", async ({ mount, page }) => {
    await mount(
      <AccessMatrix
        mode="list"
        permissions={permissions}
        subjects={subjects}
        title="Team permissions"
        value={value}
      />,
    );
    await expectRendered(page);
  });

  test("mobile 390", async ({ mount, page }) => {
    const errors: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error") {
        errors.push(message.text());
      }
    });
    page.on("pageerror", (error) => {
      errors.push(String(error));
    });
    await page.setViewportSize({ height: 844, width: 390 });
    await mount(
      <AccessMatrix
        mode="list"
        onChange={() => {}}
        permissions={permissions}
        subjects={subjects}
        title="Team permissions"
        value={value}
      />,
    );
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
    await expectRendered(page);
    expect(errors).toEqual([]);
  });
});
