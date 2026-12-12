import { createRequire } from "node:module";
import { join } from "node:path";

import { expect } from "@playwright/experimental-ct-react";
import type { Locator, Page } from "playwright/test";

import { test } from "../../../../playwright/ct";

import { AgentReplay } from "./agent-replay.visual.fixture";
import {
  recordReplay,
  rejectionMessage,
  type ReplayScenario,
} from "./agent-replay.visual.events";

const axePath = createRequire(import.meta.url).resolve("axe-core/axe.min.js");
const axeFrames = new Set([
  "tool.start",
  "tool.error",
  "interrupt",
  "resume",
  "state.patch",
  "state.snapshot",
]);
const widths = [1280, 390] as const;

async function checkAxe(page: Page) {
  const violations = await page.evaluate(async () => {
    const { violations } = await window.axe.run("[aria-label='Agent replay']", {
      runOnly: {
        type: "tag",
        values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"],
      },
    });

    return violations.map(({ id, nodes }) => ({
      id,
      targets: nodes.map((node) => node.target),
    }));
  });

  expect(violations).toEqual([]);
}

async function screenshot(root: Locator, name: string) {
  const directory = process.env.AGENT_REPLAY_SCREENSHOTS;
  if (directory) {
    await root.screenshot({
      animations: "disabled",
      path: join(directory, `${name}.png`),
    });
  }
}

function anchors(root: Locator) {
  return root.evaluate((element) => {
    const selectors = [
      "h2",
      "select",
      '[aria-label="Replay controls"]',
      '[role="log"]',
      "form",
      "textarea[readonly]",
    ];
    return selectors.map((selector) => {
      const node = element.querySelector(selector);
      if (!node) throw new Error(`Missing layout anchor ${selector}`);
      const { height, width, x, y } = node.getBoundingClientRect();
      return { height, width, x, y };
    });
  });
}

async function checkOverflow(root: Locator) {
  const widths = await root.evaluate((element) => {
    const page = document.documentElement;
    const log = element.querySelector('[role="log"]')!;
    return [
      page.scrollWidth - page.clientWidth,
      element.scrollWidth - element.clientWidth,
      log.scrollWidth - log.clientWidth,
    ];
  });
  expect(widths).toEqual([0, 0, 0]);
}

function announcement(root: Locator) {
  return root.locator(
    '[aria-live="polite"], [aria-live="assertive"], [role="status"]:not([aria-live]), [role="log"]:not([aria-live]), [role="alert"]:not([aria-live]), output:not([aria-live])',
  );
}

async function setViewport(page: Page, width: number, dark: boolean) {
  await page.setViewportSize({ height: 820, width });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.evaluate((darkMode) => {
    document.documentElement.classList.toggle("dark", darkMode);
    document.documentElement.dataset.glass = "off";
  }, dark);
}

const scenarios: ReplayScenario[] = [
  "approval",
  "edit",
  "retry",
  "failure",
  "rejection",
];

for (const width of widths) {
  for (const scenario of scenarios) {
    for (const theme of ["light", "dark"] as const) {
      test(`every ${scenario} frame at ${width}px in ${theme}`, async ({
        mount,
        page,
      }) => {
        await setViewport(page, width, theme === "dark");
        const root = await mount(<AgentReplay initialScenario={scenario} />);
        await page.addScriptTag({ path: axePath });
        await page.evaluate(() => document.fonts.ready);

        const frames = recordReplay(scenario);
        const next = root.getByRole("button", { name: "Next" });
        const status = announcement(root);
        const initialAnchors = await anchors(root);
        let previousAnnouncement = frames[0]?.announcement;
        await next.focus();

        for (const [
          index,
          { announcement, event, snapshot },
        ] of frames.entries()) {
          expect(snapshot.lastSeq).toBe(index);
          if (event) await next.press("Enter");
          await expect(status).toHaveCount(1);
          await expect(status).toHaveAttribute("aria-live", "polite");
          await expect(status).toHaveRole("status");
          await expect(status).toHaveAttribute("data-frame", String(index));
          await expect(root.locator("[data-message-id]")).toHaveCount(
            snapshot.messages.length,
          );
          await expect(status).toHaveText(announcement);
          await expect(next).toBeFocused();
          await checkOverflow(root);
          expect(await anchors(root)).toEqual(initialAnchors);
          if (event?.type.endsWith(".delta")) {
            await expect(status).toHaveText(previousAnnouncement ?? "");
          }
          previousAnnouncement = announcement;

          if (!event) continue;
          await expect(status).toHaveAttribute("data-event", event.type);
          const final = snapshot.lastSeq === frames.length - 1;
          if (axeFrames.has(event.type) || final) await checkAxe(page);
          if (
            width === 390 &&
            scenario === "approval" &&
            event.type === "tool.start"
          ) {
            await expect(
              root.getByText("Export the community garden's planting notes."),
            ).toBeInViewport({ ratio: 0.99 });
          }
          if (
            width === 390 &&
            scenario === "rejection" &&
            event.type === "state.snapshot"
          ) {
            const approval = root.getByRole("group", {
              name: "Approve the CSV export?",
            });
            await expect(
              approval.getByText("Approve the CSV export?"),
            ).toBeInViewport({ ratio: 0.99 });
            await expect(approval.getByText("Pending")).toBeInViewport({
              ratio: 0.99,
            });
          }
          if (
            (scenario === "approval" &&
              ["tool.start", "state.patch", "interrupt", "resume"].includes(
                event.type,
              )) ||
            (scenario === "failure" && event.type === "tool.error") ||
            (width === 390 &&
              scenario === "rejection" &&
              event.type === "state.snapshot") ||
            (scenario === "approval" && final)
          ) {
            await screenshot(
              root,
              `${scenario}-${width}-${theme}-${event.type}`,
            );
          }
        }

        await expect(next).toHaveAttribute("aria-disabled", "true");
        const previous = root.getByRole("button", { name: "Previous" });
        await previous.press("Enter");
        await expect(previous).toBeFocused();
        await expect(status).toHaveAttribute(
          "data-frame",
          String(frames.length - 2),
        );
        const reset = root.getByRole("button", { name: "Reset" });
        await reset.press("Enter");
        await expect(reset).toBeFocused();
        await expect(status).toHaveAttribute("data-frame", "0");
      });
    }
  }
}

function frameIndex(scenario: ReplayScenario, type: string) {
  return recordReplay(scenario).findIndex(({ event }) => event?.type === type);
}

test("changing scenarios rewinds with focus on the scenario picker", async ({
  mount,
}) => {
  const root = await mount(
    <AgentReplay initialFrame={frameIndex("approval", "interrupt")} />,
  );
  const picker = root.getByRole("combobox", { name: "Scenario" });
  await picker.focus();
  await picker.selectOption("failure");
  await expect(announcement(root)).toHaveAttribute("data-frame", "0");
  await expect(picker).toBeFocused();
  await expect(root.getByRole("button", { name: "Approve" })).toHaveCount(0);

  await picker.selectOption("approval");
  await expect(announcement(root)).toHaveAttribute("data-frame", "0");
  await expect(picker).toBeFocused();
});

test("keyboard approval advances to a matching host acknowledgement", async ({
  mount,
  page,
}) => {
  await setViewport(page, 390, true);
  const root = await mount(
    <AgentReplay initialFrame={frameIndex("approval", "interrupt")} />,
  );
  const approval = root.getByRole("group", { name: "Approve the CSV export?" });
  await expect(approval.getByText("Pending")).toBeVisible();
  const approve = approval.getByRole("button", { name: "Approve" });
  await approve.focus();
  await page.keyboard.press("Enter");
  await expect(approval.getByText("Approved")).toBeFocused();
  await expect(announcement(root)).toHaveText("Export approved.");
  await expect(announcement(root)).toHaveAttribute("data-event", "resume");
  await expect(approve).toHaveCount(0);
  await checkOverflow(root);
});

test("edit validates and acknowledges the filename the user entered", async ({
  mount,
}) => {
  const root = await mount(
    <AgentReplay
      initialFrame={frameIndex("edit", "interrupt")}
      initialScenario="edit"
    />,
  );
  const editor = root.getByRole("textbox", { name: /Filename/ });
  const save = root.getByRole("button", { name: "Save filename" });
  await editor.fill("not-a-csv");
  await expect(save).toBeDisabled();
  await editor.fill("spring-summary.csv");
  await save.press("Enter");
  await expect(root.getByText("Edited")).toBeFocused();
  await expect(root.getByText("spring-summary.csv")).toBeVisible();
  await expect(announcement(root)).toHaveAttribute("data-event", "resume");
});

test("retry is acknowledged as a retry before the export completes", async ({
  mount,
}) => {
  const root = await mount(
    <AgentReplay
      initialFrame={frameIndex("retry", "interrupt")}
      initialScenario="retry"
    />,
  );
  await root.getByRole("button", { name: "Retry export" }).press("Enter");
  await expect(root.getByText("Retried")).toBeFocused();
  await expect(announcement(root)).toHaveText("Export restarted.");
  await expect(root.getByText("12 planting notes exported.")).toHaveCount(0);
  await expect(announcement(root)).toHaveAttribute("data-event", "resume");
});

test("tool failure replaces the pending result with a readable error", async ({
  mount,
}) => {
  const root = await mount(
    <AgentReplay
      initialFrame={frameIndex("failure", "tool.error") - 1}
      initialScenario="failure"
    />,
  );
  const result = root.getByRole("region", { name: "Tool result" });
  await expect(result).toHaveAttribute("aria-busy", "true");
  await root.getByRole("button", { name: "Next" }).press("Enter");
  await expect(result).not.toHaveAttribute("aria-busy", "true");
  await expect(result).toHaveText("The planting log could not be read.");
  await expect(root.getByRole("button", { name: "Approve" })).toHaveCount(0);
});

test("host rejection leaves approval pending and preserves the keyboard path", async ({
  mount,
  page,
}) => {
  await setViewport(page, 390, false);
  const root = await mount(
    <AgentReplay
      initialFrame={frameIndex("rejection", "interrupt")}
      initialScenario="rejection"
    />,
  );
  const approval = root.getByRole("group", { name: "Approve the CSV export?" });
  const editor = approval.getByRole("textbox", { name: "Filename" });
  await editor.fill("spring-summary.csv");
  const approve = approval.getByRole("button", { name: "Approve" });
  await approve.press("Enter");
  await expect(approval.getByText("Pending")).toBeVisible();
  await expect(approval.getByText(rejectionMessage)).toBeVisible();
  await expect(approve).toBeFocused();
  await expect(approve).toBeEnabled();
  await expect(editor).toHaveValue("spring-summary.csv");
  await expect(announcement(root)).toHaveAttribute(
    "data-event",
    "state.snapshot",
  );
  await approve.press("Enter");
  await expect(approval.getByText("Approved")).toBeFocused();
  await expect(approval.getByText(rejectionMessage)).toHaveCount(0);
});

test("an edit after host rejection stays acknowledged through the final frame", async ({
  mount,
  page,
}) => {
  await setViewport(page, 390, true);
  const root = await mount(
    <AgentReplay
      initialFrame={frameIndex("rejection", "interrupt")}
      initialScenario="rejection"
    />,
  );
  const approval = root.getByRole("group", { name: "Approve the CSV export?" });
  const next = root.getByRole("button", { name: "Next" });
  const status = announcement(root);
  await approval.getByRole("button", { name: "Approve" }).press("Enter");
  await expect(approval.getByText(rejectionMessage)).toBeVisible();
  await approval
    .getByRole("textbox", { name: "Filename" })
    .fill("spring-summary.csv");
  await approval.getByRole("button", { name: "Save filename" }).press("Enter");
  await expect(approval.getByText("Edited")).toBeFocused();
  await expect(status).toHaveAttribute("data-event", "resume");

  const frames = recordReplay("rejection");
  for (const {
    snapshot: { lastSeq },
  } of frames.slice(frameIndex("rejection", "resume") + 1)) {
    await next.press("Enter");
    await expect(status).toHaveAttribute("data-frame", String(lastSeq));
    await expect
      .soft(approval.getByText("Edited"))
      .toBeVisible({ timeout: 500 });
  }

  const deny = approval.getByRole("button", { name: "Deny" });
  if (await deny.count()) await deny.press("Enter");
  await next.press("Enter");
  await expect(status).toHaveAttribute("data-frame", String(frames.length - 1));
  await expect(deny).toHaveCount(0);
  await expect(approval.getByText("spring-summary.csv")).toBeVisible();
});

test("Deny in the host rejection scenario is acknowledged when replay steps forward", async ({
  mount,
}) => {
  const root = await mount(
    <AgentReplay
      initialFrame={frameIndex("rejection", "interrupt")}
      initialScenario="rejection"
    />,
  );
  const approval = root.getByRole("group", { name: "Approve the CSV export?" });
  const status = announcement(root);
  const next = root.getByRole("button", { name: "Next" });
  await approval.getByRole("button", { name: "Deny" }).press("Enter");
  await expect(status).toHaveText(rejectionMessage);
  await expect(approval.getByText("Pending")).toBeVisible();

  await next.press("Enter");
  await expect(status).toHaveAttribute("data-event", "resume");
  await expect(status).toHaveText("Export denied.");
  await expect(approval.getByText("Denied")).toBeVisible();

  const frames = recordReplay("rejection", { action: "deny" });
  for (const frame of frames.slice(frameIndex("rejection", "resume") + 1)) {
    await next.press("Enter");
    await expect(status).toHaveAttribute(
      "data-frame",
      String(frame.snapshot.lastSeq),
    );
  }
  await expect(status).toHaveAttribute("data-event", "message.finish");
  await expect(status).toHaveText("Export declined.");
  await expect(approval.getByText("Denied")).toBeVisible();
  await expect(approval.getByRole("button")).toHaveCount(0);
  await expect(next).toHaveAttribute("aria-disabled", "true");
});

test("the approval recording shows a tool result and state patch before the interrupt", async ({
  mount,
}) => {
  const initialFrame = frameIndex("approval", "tool.args.ready");
  const root = await mount(<AgentReplay initialFrame={initialFrame} />);
  const next = root.getByRole("button", { name: "Next" });
  const status = announcement(root);
  for (const type of ["tool.result", "state.patch", "interrupt", "resume"]) {
    await next.press("Enter");
    await expect(status).toHaveAttribute("data-event", type, { timeout: 1000 });
    if (type === "tool.result") {
      await expect(root.getByText("Planting log checked.")).toBeVisible();
    }
    if (type === "state.patch") {
      await expect(root.getByText("Prepared rows: 12")).toBeVisible();
      await expect(root.getByRole("button", { name: "Approve" })).toHaveCount(
        0,
      );
    }
  }
  const approval = root.getByRole("group", { name: "Approve the CSV export?" });
  await expect(approval.getByText("Approved")).toBeVisible();
});

test("argument and result updates retain the tool disclosure and the user's choice", async ({
  mount,
}) => {
  const root = await mount(
    <AgentReplay initialFrame={frameIndex("approval", "tool.start")} />,
  );
  const next = root.getByRole("button", { name: "Next" });
  const args = root.getByRole("region", { name: "Tool arguments" });
  const result = root.locator("summary", { hasText: "Tool output" });
  const disclosure = await result.elementHandle();
  await result.press("Enter");
  await expect(root.getByRole("region", { name: "Tool result" })).toHaveCount(
    0,
  );
  await next.press("Enter");
  await expect(args).toHaveText('{"filename":"field-');
  await next.press("Enter");
  await expect(args).toHaveText('{"filename":"field-notes.csv"}');
  for (
    let frame = frameIndex("approval", "tool.args.ready");
    frame <= frameIndex("approval", "resume") + 1;
    frame++
  ) {
    await next.press("Enter");
    await expect(next).toBeFocused();
    await expect(root.getByRole("region", { name: "Tool result" })).toHaveCount(
      0,
    );
    expect(
      await result.evaluate((node, original) => node === original, disclosure),
    ).toBe(true);
  }
  await result.press("Enter");
  await expect(root.getByRole("region", { name: "Tool result" })).toHaveText(
    "12 planting notes exported.",
  );
});
