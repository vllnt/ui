import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import registry from "../registry.json";
import { inlineLibraryHelpers } from "../scripts/inline-library-helpers";
import {
  alignSiteShellUiChannel,
  missingItemUiPresetRules,
  missingUiPresetRules,
  readPublishedExports,
} from "../scripts/registry-ui-exports";

const libraryRoot = join(__dirname, "../../../packages/ui/src/lib");
const publishedExports = readPublishedExports("0.4.0");

describe("inlineLibraryHelpers", () => {
  it("copies an unpublished pure helper and preserves imports that stable provides", () => {
    const source = [
      'import { resolveLabels as getLabels } from "../../../lib/resolve-labels";',
      'import { cn } from "../../../lib/utils";',
    ].join("\n");
    const { code, files } = inlineLibraryHelpers(
      source,
      libraryRoot,
      publishedExports,
    );

    expect(code).toContain(
      'import { resolveLabels as getLabels } from "./vllnt-resolve-labels";',
    );
    expect(code).toContain('import { cn } from "../../../lib/utils";');
    expect(files.get("registry/default/lib/vllnt-resolve-labels.ts")).toContain(
      "export function resolveLabels",
    );
  });

  it("installs the focus ring alongside its card-link re-export", () => {
    const source =
      'import { CARD_LINK_FOCUS_RING } from "../../lib/card-link-focus-ring";';
    const { code, files } = inlineLibraryHelpers(
      source,
      libraryRoot,
      publishedExports,
    );

    expect(code).toContain('from "./vllnt-card-link-focus-ring"');
    expect(
      files.get("registry/default/lib/vllnt-card-link-focus-ring.ts"),
    ).toContain(
      'export { FOCUS_RING as CARD_LINK_FOCUS_RING } from "./vllnt-focus-ring";',
    );
    expect(files.get("registry/default/lib/vllnt-focus-ring.ts")).toContain(
      "export const FOCUS_RING",
    );
  });

  it("inlines a focus ring composed from a local string constant", () => {
    const source =
      'import { FOCUS_RING_INSET } from "../../../lib/focus-ring";';
    const { code, files } = inlineLibraryHelpers(
      source,
      libraryRoot,
      publishedExports,
    );

    expect(code).toContain('from "./vllnt-focus-ring"');
    expect(files.get("registry/default/lib/vllnt-focus-ring.ts")).toContain(
      "export const FOCUS_RING_INSET = `focus-visible:ring-inset ${FOCUS_RING}`;",
    );
  });

  it("leaves a template that depends on an ambient constant for the canary fallback", () => {
    const directory = mkdtempSync(join(tmpdir(), "registry-helpers-"));
    const source = 'import { INSET } from "../../lib/ambient-ring";';
    try {
      writeFileSync(
        join(directory, "ambient-ring.ts"),
        'declare const RING = "ring";\nexport const INSET = `inset ${RING}`;\n',
      );

      expect(inlineLibraryHelpers(source, directory, publishedExports)).toEqual(
        {
          code: source,
          files: new Map(),
        },
      );
    } finally {
      rmSync(directory, { force: true, recursive: true });
    }
  });

  it("copies the hit-area helper into the installed files", () => {
    const source = 'import { HIT_AREA } from "../../lib/hit-area";';
    const { files } = inlineLibraryHelpers(
      source,
      libraryRoot,
      publishedExports,
    );

    expect(files.get("registry/default/lib/vllnt-hit-area.ts")).toContain(
      "relative ui-hit-area after:absolute after:left-1/2 after:top-1/2 after:size-full after:min-h-[var(--target-min,1.5rem)] after:min-w-[var(--target-min,1.5rem)]",
    );
  });

  it.each(["button", "shimmer-button", "shiny-button", "magnetic-button"])(
    "installs stable @vllnt/ui with 0.5.0 hit-target rules for %s",
    (name) => {
      const item = registry.items.find((entry) => entry.name === name);
      expect(item?.dependencies).toContain("@vllnt/ui");
      expect(item?.dependencies).not.toContain("@vllnt/ui@canary");
    },
  );

  it.each(["approval-request", "data-table", "text-field"])(
    "installs stable @vllnt/ui with 0.5.0 input-mode controls for %s",
    (name) => {
      const item = registry.items.find((entry) => entry.name === name);
      expect(item?.dependencies).toContain("@vllnt/ui");
      expect(item?.dependencies).not.toContain("@vllnt/ui@canary");
    },
  );

  it.each([
    "site-footer",
    "site-header",
    "site-header-static",
    "skip-link",
    "theme-bar",
  ])("keeps the shell family aligned on stable when installing %s", (name) => {
    const item = registry.items.find((entry) => entry.name === name);
    expect(item?.dependencies).toContain("@vllnt/ui");
    expect(item?.dependencies).not.toContain("@vllnt/ui@canary");
  });

  it("promotes all site-shell parts to canary whenever one sibling needs canary", () => {
    const items = [
      { dependencies: ["@vllnt/ui"], name: "site-footer" },
      { dependencies: ["@vllnt/ui@canary"], name: "site-header" },
      { dependencies: ["@vllnt/ui"], name: "site-header-static" },
      { dependencies: ["@vllnt/ui"], name: "skip-link" },
      { dependencies: ["@vllnt/ui"], name: "theme-bar" },
      { dependencies: ["@vllnt/ui"], name: "button" },
    ];
    expect(alignSiteShellUiChannel(items)).toEqual([
      "site-footer",
      "site-header-static",
      "skip-link",
      "theme-bar",
    ]);
    expect(items.find((item) => item.name === "button")?.dependencies).toEqual([
      "@vllnt/ui",
    ]);
  });

  it("reports missing stable preset rules for every registry item", () => {
    const files = new Map([
      [
        "registry/default/example.tsx",
        'import { Button } from "@vllnt/ui"; export const Example = Button;',
      ],
    ]);
    const exempt = registry.items
      .filter(
        ({ name }) =>
          missingItemUiPresetRules(files, "0.4.0", name).length === 0,
      )
      .map(({ name }) => name);

    expect(exempt).toEqual([]);
  }, 15_000);

  it.each([
    ["number-input", "NumberInput"],
    ["zoom-hud", "ZoomHUD"],
  ])(
    "detects 0.4.0 hit-row gap and installs stable 0.5.0 preset for %s",
    (name, component) => {
      const files = new Map([
        [
          "registry/default/example.tsx",
          `import { ${component} } from "@vllnt/ui"; export const Example = ${component};`,
        ],
      ]);
      expect(missingItemUiPresetRules(files, "0.4.0", name)).toContain(
        "data-hit-row",
      );
      expect(missingItemUiPresetRules(files, "0.5.0", name)).toEqual([]);

      const item = registry.items.find((entry) => entry.name === name);
      expect(item?.dependencies).toContain("@vllnt/ui");
      expect(item?.dependencies).not.toContain("@vllnt/ui@canary");
    },
  );

  it.each([
    "button-group",
    "calendar",
    "range-calendar",
    "tag-group",
    "toolbar",
  ])("keeps the dense hit-area override on stable for %s", (name) => {
    const item = registry.items.find((entry) => entry.name === name);
    expect(item?.dependencies).toContain("@vllnt/ui");
  });

  it("follows the imported package binding and its runtime dependencies", () => {
    const path = "registry/default/example/example.tsx";
    const files = new Map([
      [
        path,
        'import { TextField as Field } from "@vllnt/ui"; export const Example = Field;',
      ],
    ]);
    expect(missingItemUiPresetRules(files, "0.4.0", "example")).toContain(
      "--target-min",
    );

    files.set(
      path,
      [
        'import type { Button } from "@vllnt/ui";',
        'import { ToastTitle, type ToastAction } from "@vllnt/ui";',
        "export const Example = ToastTitle;",
      ].join("\n"),
    );
    expect(missingItemUiPresetRules(files, "0.4.0", "example")).toEqual([]);
  });

  it("checks used helper bindings and lets a dense override supply its own size", () => {
    const path = "registry/default/example/example.tsx";
    const source = `
      import { HIT_AREA as grow, HIT_AREA_DENSE as dense } from "../../lib/hit-area";
      export const Example = <div className={dense} />;
    `;
    const { code, files } = inlineLibraryHelpers(
      source,
      libraryRoot,
      publishedExports,
    );
    files.set(path, code);
    expect(missingItemUiPresetRules(files, "0.4.0", "example")).toEqual([]);

    files.set(path, code.replace("className={dense}", "className={grow}"));
    expect(missingItemUiPresetRules(files, "0.4.0", "example")).toEqual(
      expect.arrayContaining(["ui-hit-area", "--target-min"]),
    );
  });

  it("ignores preset markers in line, block, JSDoc and JSX comments", () => {
    const source = `
      // ui-effect-clip, data-input
      /* ui-magnetic-button, --target-min */
      /** HIT_AREA and ui-hit-area */
      export const Example = <button>{/* data-hit-row */}Save</button>;
    `;

    expect(missingUiPresetRules(source, "0.4.0")).toEqual([]);
  });

  it("checks preset markers against the published stable baseline", () => {
    const source = `
      const example = <button data-hit-row="" data-input="touch"
        className={HIT_AREA + " ui-effect-clip ui-magnetic-button ui-hit-area [min-width:var(--target-min)]"} />;
    `;

    expect(missingUiPresetRules(source, "0.4.0")).toEqual([
      "ui-effect-clip",
      "ui-magnetic-button",
      "ui-hit-area",
      "HIT_AREA",
      "data-hit-row",
      "data-input",
      "--target-min",
    ]);
    expect(missingUiPresetRules(source, "0.5.0")).toEqual([]);
  });

  it("inlines the standalone effect button helper", () => {
    const source =
      'import { attachEffectButtonClip, EFFECT_BUTTON_FACE, EFFECT_BUTTON_SHEEN } from "../../lib/effect-button-clip";';
    const { code, files } = inlineLibraryHelpers(
      source,
      libraryRoot,
      publishedExports,
    );

    expect(code).toContain('from "./vllnt-effect-button-clip"');
    expect(
      files.get("registry/default/lib/vllnt-effect-button-clip.ts"),
    ).toContain("export function attachEffectButtonClip");
  });

  it("leaves unpublished hooks with dependencies for the canary fallback", () => {
    const source =
      'import { useHoverDismiss } from "../../../lib/use-hover-dismiss";';
    expect(inlineLibraryHelpers(source, libraryRoot, publishedExports)).toEqual(
      {
        code: source,
        files: new Map(),
      },
    );
  });
});
