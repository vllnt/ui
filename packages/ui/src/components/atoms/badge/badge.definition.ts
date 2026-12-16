import { componentContracts } from "@vllnt/ui-core";

import type { ComponentDefinition } from "../../../lib/component-definition";

/**
 * Badge, described once. `pnpm -F @vllnt/ui definitions:generate` writes `badge.stories.tsx`,
 * `badge.generated.test.tsx` and `badge.mdx` from it. `badge.tsx`, `badge.test.tsx` and
 * `badge.visual.tsx` stay hand-written.
 */
export const definition = {
  args: { children: "Badge", variant: "default" },
  cases: [
    {
      args: { dot: true, tone: "success" },
      expect: {
        classes: ["bg-secondary", "gap-1.5"],
        contains: ['[data-badge-dot][aria-hidden="true"]'],
        withoutClasses: ["bg-primary"],
      },
      name: "a status tone with no variant draws the secondary surface and a hidden dot",
    },
    {
      args: { tone: "danger-solid", variant: "secondary" },
      expect: { classes: ["bg-destructive"], withoutClasses: ["bg-secondary"] },
      name: "a surface tone replaces the variant",
    },
    {
      args: { size: "inline" },
      expect: { classes: ["leading-4"] },
      name: "the inline size keeps a 1rem line so it sits in running text",
    },
  ],
  contract: componentContracts.components.badge,
  docs: {
    props: [
      {
        default: "default",
        prop: "variant",
        stories: [
          "VariantDestructive",
          "VariantOutline",
          "VariantSecondary",
          "VariantSoft",
        ],
        text: [
          '`destructive` is deprecated. Use `tone="danger-solid"` for the same filled chip, or `tone="danger"` with a `dot` for a calmer one.',
          "When a status `tone` is set and `variant` is not, the surface is `secondary`.",
        ],
        values: {
          default: "Filled primary surface",
          destructive: "Filled destructive surface. Deprecated, see below",
          outline: "Hairline border, no fill",
          secondary: "Secondary surface",
          soft: "Muted surface",
        },
      },
      {
        prop: "tone",
        stories: ["Tones"],
        text: [
          "Colour is never the only signal: the label says the status in words. The dot is `aria-hidden`.",
        ],
        values: {
          danger: "Dot in the destructive colour",
          "danger-solid": "Filled destructive surface; ignores `variant`",
          "danger-tint":
            "Tinted destructive surface with a foreground label and a destructive dot; ignores `variant`. The only tinted tone",
          info: "Dot in the info colour",
          neutral: "Dot in the muted text colour",
          primary: "Dot in the primary colour",
          solid: "Filled primary surface; ignores `variant`",
          success: "Dot in the success colour",
          warning: "Dot in the warning colour",
        },
      },
      {
        order: ["header", "default", "sm", "inline"],
        prop: "size",
        stories: ["Sizes"],
        text: [
          "Heights shrink in that order: `header`, `default`, `sm`, `inline`.",
        ],
        values: {
          default: "12px label, 22px tall",
          header: "14px, 30px tall, page headers",
          inline: "10px, 18px tall, inside running text",
          sm: "11px, 20px tall, dense lists and tables",
        },
      },
      {
        prop: "border",
        stories: ["Borders"],
        text: ["Leave it out to keep the border the `variant` draws."],
        values: { none: "No border", strong: "Full-contrast 1px border" },
      },
      {
        prop: "dot",
        text: [
          "`dot` adds a leading status dot. On a filled primary or destructive surface, or without a `tone`, it follows the label colour.",
        ],
      },
    ],
    sections: [
      {
        heading: "Penpot",
        text: [
          "`variant`, `tone`, `size` and `border` are the Penpot Badge axes `Variant`, `Tone`, `Size` and `Border`, with the same values.",
        ],
      },
    ],
    usage: [
      { code: "<Badge>Badge</Badge>", story: "Default" },
      {
        code: '<Badge dot tone="success">Active</Badge>',
        story: "WithDot",
        text: "For a status chip, set a `tone` and a `dot`. The dot carries the status colour; the label stays foreground on a neutral surface, so the chip never tints.",
      },
    ],
  },
  stories: [
    { name: "Default" },
    { args: { variant: "destructive" }, name: "VariantDestructive" },
    { args: { variant: "outline" }, name: "VariantOutline" },
    { args: { variant: "secondary" }, name: "VariantSecondary" },
    { args: { variant: "soft" }, name: "VariantSoft" },
    {
      args: {
        children: "Active",
        dot: true,
        tone: "success",
        variant: "secondary",
      },
      name: "WithDot",
    },
    {
      args: { variant: "secondary" },
      name: "Tones",
      row: [
        { args: { children: "Neutral", dot: true, tone: "neutral" } },
        { args: { children: "Primary", dot: true, tone: "primary" } },
        { args: { children: "Info", dot: true, tone: "info" } },
        { args: { children: "Success", dot: true, tone: "success" } },
        { args: { children: "Warning", dot: true, tone: "warning" } },
        { args: { children: "Danger", dot: true, tone: "danger" } },
        { args: { children: "Solid", dot: true, tone: "solid" } },
        { args: { children: "Danger tint", dot: true, tone: "danger-tint" } },
        { args: { children: "Danger solid", dot: true, tone: "danger-solid" } },
      ],
    },
    {
      args: { dot: true, tone: "success", variant: "secondary" },
      name: "Sizes",
      row: [
        { args: { children: "Header", size: "header" } },
        { args: { children: "Default", size: "default" } },
        { args: { children: "Small", size: "sm" } },
        {
          args: { children: "inline", size: "inline" },
          sentence: ["Running text with an ", " chip."],
        },
      ],
    },
    {
      args: { dot: true, tone: "info", variant: "secondary" },
      name: "Borders",
      row: [
        { args: { border: "none", children: "No border" } },
        { args: { border: "strong", children: "Strong border" } },
      ],
    },
  ],
  title: "Core/Badge",
  webRender: {
    content: "children",
    leading: {
      attrs: { "aria-hidden": "true", "data-badge-dot": "" },
      style: "statusDot",
      tag: "span",
      when: "dot",
    },
    root: "span",
  },
} satisfies ComponentDefinition<typeof componentContracts.components.badge>;
