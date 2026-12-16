import { createRequire } from "node:module";

import { expect } from "@playwright/experimental-ct-react";
import type { Page } from "playwright/test";

import { expectRendered, test } from "../../../../playwright/ct";

import { AIToolCallDisplay, type StreamedAIToolCallDisplayProps } from "./ai-tool-call-display";

const axePath = createRequire(import.meta.url).resolve("axe-core/axe.min.js");

async function expectAccessibleFrame(page: Page) {
  const violations = await page.evaluate(async () => {
    const result = await window.axe.run("main", {
      runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] },
    });
    return result.violations.map(({ id, nodes }) => ({ id, targets: nodes.map(({ target }) => target) }));
  });
  expect(violations).toEqual([]);
}

function toolFrame(props: StreamedAIToolCallDisplayProps) {
  return (
    <main className="bg-background p-3 text-foreground">
      <AIToolCallDisplay input='{"query":"deploy logs"}' {...props} />
    </main>
  );
}

test.describe("AIToolCallDisplay Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(
      <div className="max-w-2xl p-6">
        <AIToolCallDisplay
          description="Ran a targeted search across the workspace for registry preview wiring."
          duration="0.4s"
          input='{"pattern":"component-preview"}'
          output='{"matches":5}'
          status="complete"
          toolName="search_files"
        />
      </div>,
    );

    await expectRendered(page);
  });

  test("rings the disclosures on keyboard focus", async ({ mount, page }) => {
    const component = await mount(
      <AIToolCallDisplay
        input='{"suite":"ui"}'
        output='{"status":"ok"}'
        status="complete"
        toolName="tests.run"
      />,
    );
    const input = component.getByText("Tool input");
    const output = component.getByText("Tool output");

    await input.click();
    await expect(input).toBeFocused();
    await expect(input).toHaveCSS("box-shadow", "none");

    await page.keyboard.press("Tab");
    await expect(output).toBeFocused();
    await expect(output).not.toHaveCSS("box-shadow", "none");

    await page.keyboard.press("Shift+Tab");
    await expect(input).toBeFocused();
    await expect(input).not.toHaveCSS("box-shadow", "none");
  });

  for (const keepOpen of [true, false]) {
    test(`keeps the output ${keepOpen ? "reopened" : "closed"} when a running call completes without a phase`, async ({ mount }) => {
      const toolName = "fetch_logs";
      const component = await mount(toolFrame({
        output: "Preliminary logs",
        status: "running",
        toolName,
      }));
      const summary = component.getByText("Tool output", { exact: true });
      const preliminary = component.getByText("Preliminary logs");
      await expect(preliminary).toBeVisible();
      await summary.press("Enter");
      await expect(preliminary).toBeHidden();
      if (keepOpen) {
        await summary.press("Space");
        await expect(preliminary).toBeVisible();
      }

      await component.update(toolFrame({ output: "Final logs", status: "complete", toolName }));
      await expect(summary).toBeFocused();
      await expect(component.getByText("Final logs")).toBeVisible({ visible: keepOpen });
    });
  }

  test("folds untouched output when a running call completes without a phase", async ({ mount }) => {
    const toolName = "fetch_logs";
    const component = await mount(toolFrame({ output: "Logs", status: "running", toolName }));
    const payload = component.getByText("Logs", { exact: true });
    await expect(payload).toBeVisible();

    await component.update(toolFrame({ output: "Logs", status: "complete", toolName }));
    await expect(payload).toBeHidden();
  });

  test("keeps the output disclosure and scroll area across streamed frames at 390 px", async ({ mount, page }) => {
    await page.setViewportSize({ height: 844, width: 390 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    const toolName = "search_deployment_logs".repeat(6);
    const component = await mount(toolFrame({ phase: "loading", toolName }));
    await page.addScriptTag({ path: axePath });
    const disclosure = component.getByText("Tool output", { exact: true });
    const result = component.locator('section[aria-label="Tool result"]');
    const status = component.getByRole("status");
    await expect(result).toHaveAttribute("aria-busy", "true");
    await expect(result.locator('[aria-hidden="true"]')).toHaveCSS("animation-name", "none");
    await expect(status).toContainText("Waiting for tool output.");
    await expectAccessibleFrame(page);

    await page.keyboard.press("Tab");
    await expect(component.getByText("Tool input")).toBeFocused();
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    await expect(disclosure).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(result).toBeHidden();

    const output = "rpc_search_result_".repeat(160);
    await component.update(toolFrame({ output, phase: "streaming", result: <p>Formatted result</p>, toolName }));
    await expect(disclosure).toBeFocused();
    await expect(result).toBeAttached();
    await expect(result).toBeHidden();
    await page.keyboard.press("Space");
    await expect(result).toContainText(output);
    await expect(component.getByText("Formatted result")).toHaveCount(0);
    await expect(status).toContainText("Tool output is streaming.");
    const scrollable = await result.evaluate((element) => element.scrollHeight > element.clientHeight);
    expect(scrollable).toBe(true);
    const pageWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(pageWidth).toBe(390);
    await expectAccessibleFrame(page);

    await component.update(toolFrame({ output: "", phase: "ready", toolName }));
    await expect(disclosure).toBeFocused();
    await expect(result).toHaveText("No output returned.");
    await expect(result).toHaveAttribute("aria-busy", "false");
    await expectAccessibleFrame(page);

    await component.update(toolFrame({ output: '{"matches":5}', phase: "ready", toolName }));
    await expect(result).toHaveText('{"matches":5}');
    await expectAccessibleFrame(page);

    await component.update(toolFrame({ output: '{"matches":5}', phase: "ready", result: <p>Formatted result</p>, status: "error", toolName }));
    await expect(disclosure).toBeFocused();
    await expect(result).toHaveText("Formatted result");
    await expect(component.getByText("complete", { exact: true })).toBeVisible();
    await expect(status).toContainText("Tool output is ready.");
    await expectAccessibleFrame(page);
  });

  test("contains a wide completed result without a phase at 390 px", async ({ mount, page }) => {
    await page.setViewportSize({ height: 844, width: 390 });
    const output = "wide_tool_result_".repeat(30);
    const component = await mount(toolFrame({
      result: <pre>{output}</pre>,
      status: "complete",
      toolName: "fetch_logs",
    }));
    await component.getByText("Tool output", { exact: true }).click();
    await expect(component.getByText(output, { exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
    const result = component.getByRole("region", { name: "Tool result" });
    expect(await result.evaluate((element) => element.scrollWidth > element.clientWidth)).toBe(true);
    await page.addScriptTag({ path: axePath });
    await expectAccessibleFrame(page);
  });

  for (const { errorMessage, label } of [
    { errorMessage: undefined, label: "missing" },
    { errorMessage: " \t\n ", label: "blank" },
  ]) {
    test(`uses a generic error message when the failure message is ${label}`, async ({ mount }) => {
      const toolName = "fetch_logs";
      const output = '{"partial":"log records"}';
      const component = await mount(toolFrame({ output, phase: "streaming", toolName }));
      await component.update(toolFrame({ errorMessage, output, phase: "error", toolName }));

      await expect(component.locator('[data-slot="alert"]')).toHaveText("The tool failed.");
      await expect(component.getByRole("status")).toHaveText("fetch_logs: The tool failed.");
      await expect(component.getByText(output, { exact: true })).toHaveCount(0);
    });
  }

  test("lets denial take precedence over ready output", async ({ mount, page }) => {
    const output = "Private logs";
    const formatted = "Formatted private logs";
    const component = await mount(toolFrame({
      output,
      phase: "ready",
      result: <p>{formatted}</p>,
      status: "denied",
      toolName: "fetch_logs",
    }));

    await expect(component.getByText("denied", { exact: true })).toBeVisible();
    await expect(component.getByRole("status")).toHaveText("fetch_logs: Tool output was denied.");
    const result = component.getByRole("region", { name: "Tool result" });
    await expect(result).toBeVisible();
    await expect(result).toHaveText("Tool output was denied.");
    await expect(component.getByText(output, { exact: true })).toHaveCount(0);
    await expect(component.getByText(formatted, { exact: true })).toHaveCount(0);
    await page.addScriptTag({ path: axePath });
    await expectAccessibleFrame(page);
  });

  test("shows denial and failure without a second live region", async ({ mount, page }) => {
    const toolName = "fetch_logs";
    const component = await mount(toolFrame({ output: "Private logs", status: "denied", toolName }));
    await page.addScriptTag({ path: axePath });
    const result = component.getByRole("region", { name: "Tool result" });
    await expect(result).toHaveText("Tool output was denied.");
    await expect(component.getByText("Private logs")).toHaveCount(0);
    await expectAccessibleFrame(page);

    const errorMessage = "The service is unavailable. Retry in a minute.";
    await component.update(toolFrame({ errorMessage, phase: "error", toolName }));
    await expect(result.locator('[data-slot="alert"]')).toHaveText(errorMessage);
    await expect(component.getByRole("status")).toHaveText(`${toolName}: ${errorMessage}`);
    await expect(component.getByRole("alert")).toHaveCount(0);
    await expectAccessibleFrame(page);
  });
});
