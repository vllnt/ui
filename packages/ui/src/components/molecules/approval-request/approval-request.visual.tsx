import { createRequire } from "node:module";

import { expect } from "@playwright/experimental-ct-react";

import { expectRendered, test } from "../../../../playwright/ct";

import { acknowledgeApproval } from "./__tests__/approval-request-acknowledgement";
import { ApprovalRequestHost } from "./__tests__/approval-request-host";
import {
  ApprovalRequest,
  type ApprovalRequestProps,
} from "./approval-request";

const noop = (): void => {};
const axePath = createRequire(import.meta.url).resolve("axe-core/axe.min.js");

const baseProps: ApprovalRequestProps = {
  action: "pnpm db:migrate --env production",
  detail: "The agent wants to apply 3 pending migrations to the database.",
  onApprove: noop,
  onDeny: noop,
  remember: { label: "Always allow this command in this workspace" },
  risk: "medium",
  title: "Run database migration",
};

test.describe("ApprovalRequest Visual", () => {
  test("pending medium", async ({ mount, page }) => {
    await mount(<ApprovalRequest {...baseProps} />);
    await expectRendered(page);
  });

  test("pending high", async ({ mount, page }) => {
    await mount(
      <ApprovalRequest
        {...baseProps}
        action="rm -rf ./dist ./node_modules/.cache"
        detail="Deletes build output and caches. This cannot be undone."
        risk="high"
        title="Delete build output"
      />,
    );
    await expectRendered(page);
  });

  test("pending low", async ({ mount, page }) => {
    await mount(
      <ApprovalRequest
        {...baseProps}
        action="git status --short"
        detail="Reads the working tree. Nothing is changed."
        remember={undefined}
        risk="low"
        title="Read repository status"
      />,
    );
    await expectRendered(page);
  });

  test("approved", async ({ mount, page }) => {
    await mount(<ApprovalRequest {...baseProps} status="approved" />);
    await expectRendered(page);
  });

  test("denied", async ({ mount, page }) => {
    await mount(
      <ApprovalRequest {...baseProps} risk="high" status="denied" />,
    );
    await expectRendered(page);
  });

  test("expired", async ({ mount, page }) => {
    await mount(<ApprovalRequest {...baseProps} status="expired" />);
    await expectRendered(page);
  });

  test("hud", async ({ mount, page }) => {
    await mount(<ApprovalRequest {...baseProps} placement="hud" />);
    await expectRendered(page);
  });

  test("dialog", async ({ mount, page }) => {
    await mount(<ApprovalRequest {...baseProps} placement="dialog" />);
    await expectRendered(page);
  });

  test("approve and deny buttons call their handlers", async ({ mount }) => {
    let approved = 0;
    let denied = 0;
    const component = await mount(
      <ApprovalRequest
        {...baseProps}
        onApprove={() => {
          approved += 1;
        }}
        onDeny={() => {
          denied += 1;
        }}
      />,
    );
    await component.getByRole("button", { name: "Approve" }).click();
    await expect.poll(() => approved).toBe(1);
    expect(denied).toBe(0);
    await component.getByRole("button", { name: "Deny" }).click();
    await expect.poll(() => denied).toBe(1);
  });

  test("a mismatched approval stays pending on a later Approve click until a fresh response", async ({ mount }) => {
    const submitted: string[] = [];
    const acknowledgement = acknowledgeApproval({
      decision: { action: "approve" },
      interruptId: "current",
      type: "resume",
    });
    const request = {
      ...baseProps,
      interruptId: "current",
      onApprove: () => { submitted.push("approve"); },
      onDeny: () => { submitted.push("deny"); },
    };
    const card = await mount(<ApprovalRequest {...request} />);
    const status = card.getByRole("status");
    await card.getByRole("button", { name: "Deny" }).click();
    await expect.poll(() => submitted).toEqual(["deny"]);
    await card.update(<ApprovalRequest {...request} acknowledgement={acknowledgement} />);
    await expect(status).toHaveText("Pending");

    const approve = card.getByRole("button", { name: "Approve" });
    await approve.click();
    await expect.poll(() => submitted).toEqual(["deny", "approve"]);
    await card.update(<ApprovalRequest {...request} acknowledgement={acknowledgement} disabled />);
    await expect(status).toHaveText("Pending");
    await expect(approve).toBeDisabled();

    await card.update(<ApprovalRequest {...request} acknowledgement={{ ...acknowledgement, seq: 2 }} />);
    await expect(status).toHaveText("Approved");
    await expect(status).toBeFocused();
  });

  test("remember checkbox toggles from the label and the keyboard", async ({
    mount,
  }) => {
    const changes: boolean[] = [];
    const component = await mount(
      <ApprovalRequest
        {...baseProps}
        remember={{
          label: "Always allow this command in this workspace",
          onCheckedChange: (checked) => {
            changes.push(checked);
          },
        }}
      />,
    );
    const checkbox = component.getByRole("checkbox", {
      name: "Always allow this command in this workspace",
    });
    await expect(checkbox).not.toBeChecked();
    await component
      .getByText("Always allow this command in this workspace")
      .click();
    await expect(checkbox).toBeChecked();
    await checkbox.focus();
    await checkbox.press("Space");
    await expect(checkbox).not.toBeChecked();
    await expect.poll(() => changes).toEqual([true, false]);
  });

  test("resolved status keeps its word and drops the buttons", async ({
    mount,
  }) => {
    const component = await mount(
      <ApprovalRequest {...baseProps} status="expired" />,
    );
    await expect(component.getByRole("status")).toHaveText("Expired");
    await expect(component.getByRole("button")).toHaveCount(0);
    await expect(component.getByRole("checkbox")).toHaveCount(0);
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
      <ApprovalRequest
        {...baseProps}
        action="curl --fail --silent --show-error https://registry.example.com/v1/packages/@vllnt/ui/versions/latest/tarball"
        detail="Downloads code from the registry and installs it in this workspace."
        risk="high"
        title="Download and install a package from the registry"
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

test.describe("ApprovalRequest host composition", () => {
  for (const { name, key, action, word } of [
    { action: "approve", key: "Enter", name: "Autoriser", word: "Autorisee" },
    { action: "deny", key: "Space", name: "Refuser", word: "Refusee" },
  ]) {
    test(`keyboard ${action} waits for acknowledgement and handles double activation`, async ({ mount, page }) => {
      const acknowledgement = Promise.withResolvers<void>();
      const submitted: string[] = [];
      const card = await mount(
        <ApprovalRequestHost
          onDecision={async (request) => {
            submitted.push(request.decision.action);
            await acknowledgement.promise;
            return acknowledgeApproval(request);
          }}
        />,
      );
      const button = card.getByRole("button", { name });
      const status = card.getByRole("status");
      await button.focus();
      await page.keyboard.press(key);
      await page.keyboard.press(key);
      await expect(status).toHaveText("Envoi en cours");
      await expect(button).toBeDisabled();
      await expect.poll(() => [...submitted]).toEqual([action]);
      acknowledgement.resolve();
      await expect(status).toHaveText(word);
      await expect(status).toBeFocused();
      await expect(card.getByRole("button")).toHaveCount(0);
      expect(submitted).toEqual([action]);
    });
  }

  test("keyboard edit preserves an invalid draft, then submits corrected input", async ({ mount, page }) => {
    const submitted: unknown[] = [];
    const card = await mount(
      <ApprovalRequestHost
        editable
        onDecision={(request) => {
          submitted.push(request);
          return Promise.resolve(acknowledgeApproval(request));
        }}
      />,
    );
    const editor = card.getByRole("textbox", { name: "Nom du fichier" });
    const save = card.getByRole("button", { name: "Enregistrer le nom" });
    await editor.focus();
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.type("rapport.txt");
    await page.keyboard.press("Tab");
    await expect(save).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(card.getByRole("alert")).toHaveText("Le nom doit se terminer par .csv.");
    await expect(editor).toHaveValue("rapport.txt");
    await expect(editor).toBeFocused();
    expect(submitted).toHaveLength(0);

    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.type("rapport-final.csv");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Enter");
    const status = card.getByRole("status");
    await expect(status).toHaveText("Nom enregistre");
    await expect(status).toBeFocused();
    await expect(card.getByText("rapport-final.csv", { exact: true })).toBeVisible();
    expect(submitted).toEqual([
      { decision: { action: "edit", input: { filename: "rapport-final.csv" } }, interruptId: "export-1", type: "resume" },
    ]);
  });

  test("host rejection re-enables the draft and returns focus for a keyboard retry", async ({ mount, page }) => {
    const rejection = Promise.withResolvers<void>();
    const submitted: string[] = [];
    const card = await mount(
      <ApprovalRequestHost
        editable
        onDecision={async (request) => {
          submitted.push(request.decision.action);
          if (request.decision.action === "retry") return acknowledgeApproval(request);
          await rejection.promise;
          return null;
        }}
      />,
    );
    const editor = card.getByRole("textbox", { name: "Nom du fichier" });
    const save = card.getByRole("button", { name: "Enregistrer le nom" });
    await editor.fill("rapport-final.csv");
    await page.keyboard.press("Tab");
    await expect(save).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(editor).toBeDisabled();
    rejection.resolve();

    await expect(card.getByRole("alert")).toContainText("Le service a refuse la demande.");
    await expect(card.getByRole("status")).toHaveText("En attente");
    await expect(editor).toBeEnabled();
    await expect(editor).toHaveValue("rapport-final.csv");
    await expect(save).toBeFocused();
    await expect(card.getByRole("button", { name: "Autoriser" })).toBeEnabled();
    await expect(card.getByRole("button", { name: "Refuser" })).toBeEnabled();
    await page.keyboard.press("Tab");
    await expect(card.getByRole("button", { name: "Reessayer" })).toBeFocused();
    await page.keyboard.press("Space");
    await expect(card.getByRole("status")).toHaveText("Relancee");
    await expect(card.getByRole("status")).toBeFocused();
    expect(submitted).toEqual(["edit", "retry"]);
  });

  test("leaves focus outside after a pointer departure during submission", async ({ mount, page }) => {
    const acknowledgement = Promise.withResolvers<void>();
    const card = await mount(
      <ApprovalRequestHost
        onDecision={async (request) => {
          await acknowledgement.promise;
          return acknowledgeApproval(request);
        }}
      />,
    );
    const approve = card.getByRole("button", { name: "Autoriser" });
    await approve.focus();
    await page.keyboard.press("Enter");
    await expect(approve).toBeDisabled();
    await page.mouse.click(10, 400);
    await expect(page.locator("body")).toBeFocused();

    acknowledgement.resolve();
    await expect(card.getByRole("status")).toHaveText("Autorisee");
    await expect(page.locator("body")).toBeFocused();
  });

  for (const dark of [false, true]) {
    test(`390 px with WCAG 2.2 AA in ${dark ? "dark" : "light"} mode`, async ({ mount, page }) => {
      await page.setViewportSize({ height: 844, width: 390 });
      await page.evaluate((enabled) => document.documentElement.classList.toggle("dark", enabled), dark);
      await page.addScriptTag({ path: axePath });
      const acknowledgement = Promise.withResolvers<void>();
      const card = await mount(
        <ApprovalRequestHost
          editable
          initialError="host"
          onDecision={async (request) => {
            await acknowledgement.promise;
            return acknowledgeApproval(request);
          }}
        />,
      );
      await expect(card.getByRole("alert")).toBeVisible();

      const check = async (subject = card) => {
        const results = await subject.evaluate(async (root) => {
          const audit = await window.axe.run(root, {
            runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] },
          });
          return {
            overflows: root.scrollWidth > root.clientWidth || document.documentElement.scrollWidth > innerWidth,
            violations: audit.violations.map(({ id, nodes }) => ({ id, targets: nodes.map(({ target }) => target) })),
          };
        });
        expect(results).toEqual({ overflows: false, violations: [] });
      };

      await check();
      const editor = card.getByRole("textbox", { name: "Nom du fichier" });
      await editor.fill("rapport.txt");
      await card.getByRole("button", { name: "Enregistrer le nom" }).click();
      await expect(editor).toHaveAttribute("aria-invalid", "true");
      await check();
      await card.getByRole("button", { name: "Autoriser" }).click();
      const status = card.getByRole("status");
      await expect(status).toHaveText("Envoi en cours");
      await check();
      acknowledgement.resolve();
      await expect(status).toHaveText("Autorisee");
      await check();

      await card.unmount();
      for (const decision of [{ action: "edit", input: null }, { action: "retry" }] as const) {
        const settled = await mount(<ApprovalRequestHost initialAcknowledgement={decision} />);
        await check(settled);
        await settled.unmount();
      }
    });
  }
});
