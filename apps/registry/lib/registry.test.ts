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

describe("registry choice dependencies", () => {
  it.each(["checkbox", "checkbox-group", "radio-group"])(
    "installs stable @vllnt/ui with 0.5.0 input-mode choice targets for %s",
    (name) => {
      const item = registry.items.find((entry) => entry.name === name);
      expect(item?.dependencies).toContain("@vllnt/ui");
      expect(item?.dependencies).not.toContain("@vllnt/ui@canary");
    },
  );
});

it("publishes the stable baseline and install channel for every item", () => {
  const { items, version } = registry;
  expect(version).toMatch(/^\d+\.\d+\.\d+$/);
  items.forEach((rawItem) => {
    const item = registryComponentSchema.parse(rawItem);
    const channel = item.dependencies?.includes("@vllnt/ui@canary")
      ? "canary"
      : "stable";
    expect(item.meta?.vllntUi, item.name).toEqual({
      channel,
      minVersion: version,
    });
    if (channel === "stable") {
      expect(item.docs, item.name).toContain(
        `Requires @vllnt/ui ${version} or newer.`,
      );
      expect(item.docs, item.name).toContain(
        `npm install @vllnt/ui@^${version}`,
      );
      expect(item.docs, item.name).toContain(`pnpm add @vllnt/ui@^${version}`);
    } else {
      expect(item.docs, item.name).toBeUndefined();
    }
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
