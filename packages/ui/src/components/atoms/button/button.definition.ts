import { componentContracts } from "@vllnt/ui-core";

import type { ComponentDefinition } from "../../../lib/component-definition";

const contract = componentContracts.components.button;

export const definition = {
  args: { children: "Button", size: "default", variant: "default" },
  cases: [
    {
      args: { className: "px-2", size: "icon", variant: "unstyled" },
      expect: { classes: ["px-2"], withoutClasses: ["size-10", "ui-hit-area"] },
      name: "uses only caller classes when unstyled",
    },
  ],
  contract,
  docs: {
    props: [
      { prop: "size", stories: ["SizeIcon", "SizeIconLg", "SizeLg", "SizeSm"] },
      {
        prop: "variant",
        stories: [
          "VariantDestructive",
          "VariantGhost",
          "VariantLink",
          "VariantOutline",
          "VariantSecondary",
          "VariantUnstyled",
        ],
        text: [
          "`unstyled` keeps the same root, content, attributes, and behavior. It skips the recipe, including the hit area, focus ring, and disabled appearance. Supply your own focus-visible and disabled styles.",
        ],
      },
    ],
    sections: [
      {
        heading: "Keyboard and forms",
        text: [
          "The browser activates an enabled native button on Enter and Space. A slotted link with an `href` keeps its own behavior and activates on Enter. The renderers use the browser's keyboard behavior for either root.",
          'The model specifies `type="button"` for the renderer-owned root when omitted. Explicit `submit` and `reset` use native form behavior, including the `form` attribute for an external form and `name` and `value` for the submitter. A supplied root retains its native defaults and semantics.',
          "With `asChild`, apply the Button classes and forwarded props to the single supplied element. Its own attributes take precedence and its classes follow the Button classes.",
        ],
      },
      {
        heading: "Hit area and input mode",
        text: [
          "A styled button extends its hit area to at least `--target-min`. The theme sets it from `data-input` on `<html>` to 24 px for `pointer`, 44 px for `touch`, or 60 px for `spatial`. Without a recognized value, a coarse pointer uses the touch size and other pointers use 24 px.",
          "ButtonGroup, Toolbar, ToggleGroup, and Calendar keep the hit area at 24 px in every mode. Use `HIT_AREA_DENSE` on a row of buttons closer than 44 px apart. A parent with `overflow: hidden` clips the larger hit area.",
        ],
      },
      {
        heading: "UnstyledButton",
        text: [
          '`UnstyledButton` from `@vllnt/ui/button` joins `className` with `cx`, so importing it avoids the `tailwind-merge` runtime. Its `type` defaults to `"button"`. Use `Button variant="unstyled"` for `asChild` composition. Supply your own `focus-visible:` and `disabled:` styles.',
          '`<UnstyledButton className="rounded-sm px-3 focus-visible:ring-2">A</UnstyledButton>`',
        ],
      },
    ],
    usage: [{ code: "<Button>Save changes</Button>", story: "Default" }],
  },
  stories: [
    { name: "Default" },
    { args: { size: "icon" }, name: "SizeIcon" },
    { args: { size: "icon-lg" }, name: "SizeIconLg" },
    { args: { size: "lg" }, name: "SizeLg" },
    { args: { size: "sm" }, name: "SizeSm" },
    { args: { variant: "destructive" }, name: "VariantDestructive" },
    { args: { variant: "ghost" }, name: "VariantGhost" },
    { args: { variant: "link" }, name: "VariantLink" },
    { args: { variant: "outline" }, name: "VariantOutline" },
    { args: { variant: "secondary" }, name: "VariantSecondary" },
    {
      args: {
        className:
          "rounded-sm border border-dashed border-border px-3 py-1 text-sm text-foreground",
        variant: "unstyled",
      },
      name: "VariantUnstyled",
    },
  ],
  title: "Core/Button",
  webRender: {
    content: "children",
    root: {
      disabled: "forward",
      form: { attributes: ["form", "name", "value"], type: "type" },
      keyboard: "native",
      slot: {
        prop: "asChild",
        targets: {
          solid: "child-element",
          svelte: "snippet-with-root-props",
          vue: "default-slot-vnode",
          wc: "light-dom-element",
        },
      },
      tag: "button",
      unstyled: "unstyled",
    },
  },
} as const satisfies ComponentDefinition<typeof contract>;
