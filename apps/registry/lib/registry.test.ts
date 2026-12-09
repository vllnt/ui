import { describe, expect, it } from "vitest";

import registry from "../registry.json";

import { registryComponentSchema } from "./registry";

const baseComponent = {
  files: [
    { path: "registry/default/button/button.tsx", type: "registry:component" },
  ],
  name: "button",
  platforms: ["web"] as const,
  title: "Button",
  type: "registry:component" as const,
};

const nativeMetadata = {
  availability: "source",
  channel: "canary",
  compatibility: "portable-options",
  package: "@vllnt/ui-native",
  source: "src/components/atoms/button/button.tsx",
  status: "experimental",
} as const;

describe("registry hit-area dependencies", () => {
  it.each([
    "button",
    "checkbox",
    "checkbox-group",
    "magnetic-button",
    "radio-group",
    "shimmer-button",
    "shiny-button",
  ])("installs a preset with input-mode hit areas for %s", (name) => {
    const item = registry.items.find((entry) => entry.name === name);
    expect(item?.dependencies).toContain("@vllnt/ui@canary");
  });
});

describe("registry component platforms", () => {
  it("accepts a web-only descriptor", () => {
    expect(registryComponentSchema.parse(baseComponent).platforms).toEqual([
      "web",
    ]);
  });

  it("accepts matching experimental native metadata and examples", () => {
    const parsed = registryComponentSchema.parse({
      ...baseComponent,
      examples: [
        {
          code: 'import { Button } from "@vllnt/ui-native";',
          framework: "react-native",
          title: "Native button",
        },
      ],
      native: nativeMetadata,
      platforms: ["web", "native"],
    });

    expect(parsed.native?.package).toBe("@vllnt/ui-native");
    expect(parsed.examples?.[0]?.framework).toBe("react-native");
  });

  it.each([
    { ...baseComponent, platforms: [] },
    { ...baseComponent, platforms: ["web", "web"] },
    { ...baseComponent, platforms: ["desktop"] },
    { ...baseComponent, platforms: ["web", "native"] },
    { ...baseComponent, native: nativeMetadata },
    { ...baseComponent, native: nativeMetadata, platforms: ["native"] },
  ])("rejects inconsistent platform metadata", (component) => {
    expect(registryComponentSchema.safeParse(component).success).toBe(false);
  });
});
