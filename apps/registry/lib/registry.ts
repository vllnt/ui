import { componentPlatforms } from "@vllnt/ui-core";
import { z } from "zod";

import registryData from "@/registry.json";

/**
 * Single parse seam for the shipped registry.json.
 *
 * Every caller imports the typed {@link registry} export instead of re-declaring
 * the registry shape and reading it through an `as Registry` cast. An unknown
 * `category` or other bad data throws here at module load.
 */

export const componentCategorySchema = z.enum([
  "ai",
  "billing",
  "content",
  "core",
  "data",
  "data-display",
  "educational",
  "form",
  "learning",
  "navigation",
  "overlay",
  "utility",
]);

export type ComponentCategory = z.infer<typeof componentCategorySchema>;

export const componentPlatformSchema = z.enum(componentPlatforms);

const componentPlatformsSchema = z
  .array(componentPlatformSchema)
  .min(1)
  .refine((platforms) => new Set(platforms).size === platforms.length, {
    message: "Component platforms must be unique.",
  });

const nativeRendererSchema = z.object({
  availability: z.enum(["package", "source"]),
  channel: z.literal("canary"),
  compatibility: z.enum(["native-adapted", "portable-options"]),
  package: z.literal("@vllnt/ui-native"),
  source: z.string(),
  status: z.literal("experimental"),
});

const stabilitySchema = z.enum([
  "beta",
  "deprecated",
  "experimental",
  "stable",
]);

const registryFileSchema = z.object({
  path: z.string(),
  type: z.string(),
});

const a11yKeyboardBindingSchema = z.object({
  action: z.string(),
  keys: z.string(),
});

const a11ySchema = z.object({
  aria: z.array(z.string()).optional(),
  focusManagement: z.enum(["auto", "manual"]).optional(),
  keyboard: z.array(a11yKeyboardBindingSchema).optional(),
  notes: z.string().optional(),
  role: z.string().optional(),
});

export const usageExampleSchema = z.object({
  code: z.string(),
  description: z.string().optional(),
  framework: z.enum(["next", "react", "react-native"]).optional(),
  storyId: z.string().optional(),
  title: z.string(),
});

export type UsageExample = z.infer<typeof usageExampleSchema>;

const componentPropertyDefinitionSchema = z.object({
  defaultValue: z.string().optional(),
  deprecated: z.boolean().optional(),
  description: z.string().optional(),
  name: z.string(),
  required: z.boolean().optional(),
  type: z.string(),
});

export const registryComponentSchema = z
  .object({
    a11y: a11ySchema.optional(),
    category: componentCategorySchema.optional(),
    dependencies: z.array(z.string()).optional(),
    description: z.string().optional(),
    docs: z.string().optional(),
    examples: z.array(usageExampleSchema).optional(),
    files: z.array(registryFileSchema),
    meta: z
      .object({
        vllntUi: z.object({
          channel: z.enum(["stable", "canary"]),
          minVersion: z.string(),
        }),
      })
      .optional(),
    name: z.string(),
    native: nativeRendererSchema.optional(),
    platforms: componentPlatformsSchema,
    props: z.array(componentPropertyDefinitionSchema).optional(),
    registryDependencies: z.array(z.string()).optional(),
    replacedBy: z.string().optional(),
    stability: stabilitySchema.optional(),
    title: z.string(),
    type: z.literal("registry:component"),
    version: z.string().optional(),
  })
  .superRefine((component, context) => {
    const supportsNative = component.platforms.includes("native");
    if (supportsNative !== Boolean(component.native)) {
      context.addIssue({
        code: "custom",
        message:
          'A component must include native metadata exactly when platforms contains "native".',
        path: ["native"],
      });
    }
    if (supportsNative && !component.platforms.includes("web")) {
      context.addIssue({
        code: "custom",
        message:
          "Native catalog entries require a paired Web implementation for browser previews.",
        path: ["platforms"],
      });
    }
  });

export type RegistryComponent = z.infer<typeof registryComponentSchema>;

export const registrySchema = z.object({
  $schema: z.string().optional(),
  generatedAt: z.string().optional(),
  homepage: z.string().optional(),
  items: z.array(registryComponentSchema),
  name: z.string(),
  version: z.string().optional(),
});

export type Registry = z.infer<typeof registrySchema>;

const shipped: Registry = registrySchema.parse(registryData);

/**
 * The components the site lists, counts and builds pages for. A deprecated item
 * is an alias that installs the files of its `replacedBy` item: `/r/<name>.json`
 * keeps serving it, but it has no page of its own and is not a second component.
 */
export const registry: Registry = {
  ...shipped,
  items: shipped.items.filter((item) => item.stability !== "deprecated"),
};

/** The registry component whose `name` is `slug`, if any. */
export function findComponent(slug: string): RegistryComponent | undefined {
  return registry.items.find((item) => item.name === slug);
}

export { type ComponentPlatform } from "@vllnt/ui-core";
