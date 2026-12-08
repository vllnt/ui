import { join } from "node:path";

import { describe, expect, it } from "vitest";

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
