import type { AdditionalInput } from "./contract.ts";

const levels = [1, 2, 3, 4, 5, 6] as const;
const variants = ["default", "destructive", "ghost", "link", "outline", "secondary", "unstyled"] as const;
const sizes = ["default", "icon", "icon-lg", "lg", "sm"] as const;

/**
 * The Heading and Button inputs every renderer mounts. The cases marked `review` are the ones a reviewer sees.
 * Unstyled Button consumers provide their own accessible hit area, so those cases pass a height.
 */
export const additionalCases: { id: string; input: AdditionalInput; review?: boolean }[] = [
  { id: "heading/default", input: { component: "heading", children: "Overview" } },
  ...levels.flatMap((level) => [undefined, ...levels].map((headingSize) => ({
    id: `heading/${level}/${headingSize ?? "auto"}`,
    input: { component: "heading" as const, level, headingSize, children: `Heading level ${level}` },
    review: headingSize === undefined,
  }))),
  ...variants.flatMap((variant) => sizes.map((size) => ({
    id: `button/${variant}/${size}`,
    input: { component: "button" as const, variant, size, children: size.startsWith("icon") ? "X" : variant,
      ...(size.startsWith("icon") && { attrs: { "aria-label": `${variant} ${size}` } }),
      ...(variant === "unstyled" && { className: "h-9 border-foreground" }),
    },
    review: size === "default",
  }))),
  { id: "button/link-slot", input: { component: "button", variant: "link", link: true, children: "More details" } },
  { id: "button/disabled", input: { component: "button", disabled: true, children: "Unavailable" } },
];
