import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { missingUiExports } from "../scripts/registry-ui-exports";

import { collectPublicExports, importedNames } from "./public-exports";

const packageEntry = join(__dirname, "../../../packages/ui/src/index.ts");

describe("importedNames", () => {
  it("lists the imported bindings of static and type-only imports from a package", () => {
    const source = [
      'import { Button, cn as classNames } from "@vllnt/ui";',
      "import {",
      "  type ButtonProps,",
      "  moveRovingFocus,",
      '} from "@vllnt/ui";',
      'import { useState } from "react";',
    ].join("\n");
    expect(importedNames(source, "@vllnt/ui")).toEqual([
      "Button",
      "cn",
      "ButtonProps",
      "moveRovingFocus",
    ]);
  });

  it("checks default imports and named re-exports while ignoring comments", () => {
    const source = [
      'import UI from "@vllnt/ui";',
      'export { AreaChart as Chart } from "@vllnt/ui";',
      '// import { Missing } from "@vllnt/ui";',
    ].join("\n");
    expect(importedNames(source, "@vllnt/ui")).toEqual([
      "default",
      "AreaChart",
    ]);
  });

  it("reports a missing export accessed through a lazy registry import", () => {
    const source =
      'import("@vllnt/ui").then((mod) => ({ default: mod.FlowDiagramContent }));';
    const snapshot = new Set(["FlowDiagramContent"]);
    expect(missingUiExports(source, snapshot)).toEqual([]);
    snapshot.delete("FlowDiagramContent");
    expect(missingUiExports(source, snapshot)).toEqual(["FlowDiagramContent"]);
  });

  it("tracks dynamic member reads through aliases and ignores shadowed bindings", () => {
    const source = [
      'const ui = await import("@vllnt/ui");',
      'ui["Dialog"];',
      "((ui) => ui.Unrelated)({ Unrelated: 1 });",
      'const { Button: Action } = await import("@vllnt/ui");',
      '(await import("@vllnt/ui")).Tabs;',
      'import("@vllnt/ui").then(({ Tooltip: Hint }) => Hint);',
    ].join("\n");
    expect(importedNames(source, "@vllnt/ui").sort()).toEqual([
      "Button",
      "Dialog",
      "Tabs",
      "Tooltip",
    ]);
  });
});

describe("collectPublicExports", () => {
  it("includes the lib helpers that generated shims import", () => {
    const exports = collectPublicExports(packageEntry);
    const required = [
      "cn",
      "moveRovingFocus",
      "useReturnFocus",
      "CHECKLIST_PROGRESS_EVENT",
      "parseChecklistStorageValue",
      "guardAnimations",
      "ButtonValueProps",
      "CloseValueProps",
      "PointerContext",
      "PopperAnchorTarget",
      "PopperMeasurable",
      "PopperProps",
      "projectEquirectangular",
      "splitPopperProps",
      "clamp",
      "containTab",
      "formatEraYear",
      "useMagnetic",
      "usePointerTransform",
      "usePopper",
      "usePrefersReducedMotion",
      "useViewportBelow",
      "yearToPercent",
    ];
    expect(required.filter((name) => !exports.has(name))).toEqual([]);
  });
});
