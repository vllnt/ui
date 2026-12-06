import { describe, expect, it } from "vitest";

import {
  dependencyName,
  importedPackages,
  itemDependencies,
  itemTypesDependencies,
  packageName,
} from "./item-dependencies";

const DECLARED = {
  dependencies: {
    "@ui-sdk/react": "0.1.0-beta.7",
    "lucide-react": "^0.468.0 || ^1.73.0",
    "react-syntax-highlighter": "^16.1.2",
  },
  devDependencies: {
    "@types/react-syntax-highlighter": "^15.5.13",
    "class-variance-authority": "^0.7.1",
  },
  peerDependencies: { "next-themes": ">=0.4.0", react: ">=19.0.0" },
};

const UI = "@vllnt/ui@^0.4.0";

describe("packageName", () => {
  it("maps a subpath to its package", () => {
    expect(packageName("@ui-sdk/react/command")).toBe("@ui-sdk/react");
    expect(
      packageName("react-syntax-highlighter/dist/esm/languages/prism/bash"),
    ).toBe("react-syntax-highlighter");
  });

  it.each(["./x", "../y", "@/lib/utils", "node:fs", "path"])(
    "ignores the relative, alias or builtin specifier %s",
    (specifier) => {
      expect(packageName(specifier)).toBeUndefined();
    },
  );
});

describe("importedPackages", () => {
  it("finds static, type, side-effect, re-export and dynamic imports", () => {
    const source = [
      'import * as React from "react";',
      'import { Command } from "@ui-sdk/react/command";',
      'import type { Props } from "next-themes";',
      'import "lucide-react";',
      'export { cn } from "@vllnt/ui";',
      'const lazy = () => import("react-syntax-highlighter");',
      'import Link from "next/link";',
      'import { createPortal } from "react-dom";',
      'import { jsx } from "react/jsx-runtime";',
    ].join("\n");

    expect(importedPackages(source)).toEqual([
      "@ui-sdk/react",
      "@vllnt/ui",
      "lucide-react",
      "next-themes",
      "react-syntax-highlighter",
    ]);
  });

  it("skips specifiers inside comments", () => {
    const source = [
      '/** Usage: `import { X } from "not-a-dep"` */',
      '// import { Y } from "also-not";',
      'import { cn } from "@vllnt/ui";',
    ].join("\n");

    expect(importedPackages(source)).toEqual(["@vllnt/ui"]);
  });
});

describe("itemDependencies", () => {
  it("lists @vllnt/ui first, then each import at the declared range", () => {
    const source = [
      'import { cn } from "@vllnt/ui";',
      'import { Command } from "@ui-sdk/react/command";',
      'import { Slot } from "@ui-sdk/react/primitive";',
      'import { Search } from "lucide-react";',
      'import { cva } from "class-variance-authority";',
    ].join("\n");

    expect(itemDependencies([source], DECLARED, UI)).toEqual([
      UI,
      "@ui-sdk/react@0.1.0-beta.7",
      "class-variance-authority@^0.7.1",
      "lucide-react@^0.468.0 || ^1.73.0",
    ]);
  });

  it("keeps @vllnt/ui when a file imports nothing else", () => {
    expect(
      itemDependencies(['export { AreaChart } from "@vllnt/ui"'], DECLARED, UI),
    ).toEqual([UI]);
  });

  it("throws for a package @vllnt/ui does not declare", () => {
    expect(() =>
      itemDependencies(['import x from "left-pad";'], DECLARED, UI),
    ).toThrow(/"left-pad"/);
  });
});

describe("itemTypesDependencies", () => {
  it("adds the @types package @vllnt/ui declares for an imported package", () => {
    expect(
      itemTypesDependencies(
        [UI, "react-syntax-highlighter@^16.1.2", "lucide-react@^1.73.0"],
        DECLARED,
      ),
    ).toEqual(["@types/react-syntax-highlighter@^15.5.13"]);
  });
});

describe("dependencyName", () => {
  it("strips the range, scoped or not", () => {
    expect(dependencyName("@vllnt/ui@^0.4.0")).toBe("@vllnt/ui");
    expect(dependencyName("lucide-react@^1.73.0")).toBe("lucide-react");
    expect(dependencyName("next-themes")).toBe("next-themes");
  });
});
