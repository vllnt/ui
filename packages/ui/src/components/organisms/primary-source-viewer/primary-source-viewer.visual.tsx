import { expect } from "@playwright/experimental-ct-react";
import { expectRendered, test } from "../../../../playwright/ct";

import {
  PrimarySourceAnnotation,
  PrimarySourceAnnotations,
  PrimarySourceContext,
  PrimarySourceMetadata,
  PrimarySourceQuestions,
  PrimarySourceRotate,
  PrimarySourceToolbar,
  PrimarySourceTranscription,
  PrimarySourceViewer,
  PrimarySourceZoomIn,
  PrimarySourceZoomOut,
} from "./primary-source-viewer";

test.describe("PrimarySourceViewer Visual", () => {
  test("default", async ({ mount }) => {
    const component = await mount(
      <PrimarySourceViewer
        origin="England"
        period="Medieval"
        source={{
          alt: "Historical document",
          src: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='800' height='500'%3E%3Crect width='800' height='500' fill='%230d1117'/%3E%3C/svg%3E",
          type: "image",
        }}
        title="Magna Carta (1215)"
      >
        <PrimarySourceToolbar>
          <PrimarySourceZoomIn />
          <PrimarySourceZoomOut />
          <PrimarySourceRotate />
        </PrimarySourceToolbar>
        <PrimarySourceAnnotations>
          <PrimarySourceAnnotation
            category="Artifact"
            color="amber"
            id="seal"
            note="Royal seal of King John"
            region={{ height: 12, width: 28, x: 14, y: 60 }}
          />
          <PrimarySourceAnnotation
            category="Clause"
            color="blue"
            id="clause-39"
            note="Clause 39 — Habeas corpus precursor"
            region={{ height: 10, width: 50, x: 30, y: 35 }}
          />
        </PrimarySourceAnnotations>
        <PrimarySourceTranscription>
          <p>John, by the grace of God, King of England&hellip;</p>
        </PrimarySourceTranscription>
        <PrimarySourceContext>
          <PrimarySourceMetadata>
            <dt>Date</dt>
            <dd>June 15, 1215</dd>
            <dt>Location</dt>
            <dd>Runnymede, England</dd>
          </PrimarySourceMetadata>
          <PrimarySourceQuestions>
            <p>1. What rights does this document establish?</p>
            <p>2. Why was it significant for its time?</p>
          </PrimarySourceQuestions>
        </PrimarySourceContext>
      </PrimarySourceViewer>,
    );
    await expectRendered(component);
  });

  test("annotation tooltip stays open under the pointer and closes on Escape (WCAG 1.4.13)", async ({
    mount,
    page,
  }) => {
    const component = await mount(
      <PrimarySourceViewer
        source={{
          alt: "Blank page",
          src: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='800' height='500'/%3E",
          type: "image",
        }}
        title="Magna Carta (1215)"
      >
        <PrimarySourceAnnotations>
          <PrimarySourceAnnotation
            category="Artifact"
            id="seal"
            note="Royal seal of King John"
            region={{ height: 12, width: 28, x: 14, y: 40 }}
          />
        </PrimarySourceAnnotations>
      </PrimarySourceViewer>,
    );
    const annotation = component.getByRole("button", {
      name: "Royal seal of King John",
    });
    const tooltip = component.locator("#seal-tooltip");

    await annotation.hover();
    await expect(tooltip).toBeVisible();
    const trigger = await annotation.boundingBox();
    const shown = await tooltip.boundingBox();
    if (!trigger || !shown) throw new Error("annotation or tooltip has no box");
    const x = shown.x + 8;
    await page.mouse.move(x, trigger.y + trigger.height - 1);
    await page.mouse.move(x, (trigger.y + trigger.height + shown.y) / 2);
    await expect(tooltip).toBeVisible();
    await page.mouse.move(x, shown.y + shown.height / 2);
    await expect(tooltip).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(tooltip).toBeHidden();

    await page.mouse.move(0, 0);
    await annotation.focus();
    await expect(tooltip).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(tooltip).toBeHidden();
    await expect(annotation).toBeFocused();
  });

  test("a note opened by keyboard focus does not block the annotation under it", async ({
    mount,
    page,
  }) => {
    const component = await mount(
      <PrimarySourceViewer
        source={{
          alt: "Blank page",
          src: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='800' height='500'/%3E",
          type: "image",
        }}
        title="Magna Carta (1215)"
      >
        <PrimarySourceAnnotations>
          <PrimarySourceAnnotation
            id="upper"
            note="Upper clause"
            region={{ height: 8, width: 28, x: 14, y: 20 }}
          />
          <PrimarySourceAnnotation
            id="lower"
            note="Lower clause"
            region={{ height: 8, width: 28, x: 14, y: 30 }}
          />
        </PrimarySourceAnnotations>
      </PrimarySourceViewer>,
    );
    const upper = component.getByRole("button", { name: "Upper clause" });
    const lower = component.getByRole("button", { name: "Lower clause" });
    const tooltip = component.locator("#upper-tooltip");

    await page.mouse.move(0, 0);
    await upper.focus();
    await expect(tooltip).toBeVisible();
    const box = await lower.boundingBox();
    const shown = await tooltip.boundingBox();
    if (!box || !shown) throw new Error("annotation or note has no box");
    // A point inside both the open note and the annotation under it.
    const y = Math.max(box.y, shown.y) + 2;
    if (y >= Math.min(box.y + box.height, shown.y + shown.height)) {
      throw new Error("the note does not overlap the lower annotation");
    }
    const hit = await page.evaluate(
      ([x, y]) =>
        document
          .elementFromPoint(x, y)
          ?.closest("button")
          ?.getAttribute("aria-label") ?? null,
      [box.x + 8, y] as const,
    );
    expect(hit).toBe("Lower clause");
  });
});
