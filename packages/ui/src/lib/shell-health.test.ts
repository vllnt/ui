import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import type { ShellHealth } from "../index";

import { shellHealthHint, shellHintId } from "./shell-health";
import { STATUS_TONES } from "./status-dot";

describe("shellHintId", () => {
  it("joins the parts with dashes", () => {
    expect(shellHintId("footer", "sites", 2, "h")).toBe("footer-sites-2-h");
  });

  it("replaces spaces and other characters an id should not hold", () => {
    expect(shellHintId("footer", 'our "sites" & apps', 0, "h")).toBe(
      "footer-our-sites-apps-0-h",
    );
  });
});

describe("shellHealthHint", () => {
  it.each(STATUS_TONES)("draws a hidden %s dot and the label", (tone) => {
    const health: ShellHealth = { label: "Degraded", tone };
    expect(renderToStaticMarkup(shellHealthHint(health, "x-h"))).toMatch(
      new RegExp(
        `^<span aria-hidden="true" class="[^"]*text-muted-foreground[^"]*" data-slot="shell-health" id="x-h"><span aria-hidden="true" class="[^"]*\\btext-(?:destructive|info|muted-foreground|primary|success|warning)\\b[^"]*"></span>Degraded</span>$`,
      ),
    );
  });

  it("draws nothing without a health or with an empty label", () => {
    expect(shellHealthHint(undefined, "x-h")).toBeUndefined();
    expect(
      shellHealthHint({ label: "", tone: "danger" }, "x-h"),
    ).toBeUndefined();
  });

  it("draws nothing for a label of whitespace only", () => {
    expect(
      shellHealthHint({ label: " \t\n", tone: "danger" }, "x-h"),
    ).toBeUndefined();
  });
});
