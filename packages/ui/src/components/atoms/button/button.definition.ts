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
          "With `asChild`, apply the Button classes and forwarded props to the single supplied element. Its own attributes take precedence and its classes follow the Button classes. In Web Components the supplied element cannot be another Web Component host: the host warns once and renders its own button around it.",
          "The renderer model specifies a direct button for Vue, Svelte, and Solid and a light-DOM button for Web Components. The custom element host keeps its own copy of a named list of attributes and mirrors each one to the root: `disabled`, `type`, `form`, `name`, `value`, `title`, the native button inputs `popovertarget`, `popovertargetaction`, `commandfor`, `command`, `formaction`, `formmethod`, `formenctype`, `formnovalidate`, `formtarget`, and `autofocus`, and the ARIA attributes `aria-label`, `aria-labelledby`, `aria-describedby`, `aria-description`, `aria-pressed`, `aria-expanded`, `aria-haspopup`, `aria-controls`, `aria-current`, `aria-disabled`, `aria-hidden`, `aria-keyshortcuts`, `aria-roledescription`, and `aria-details`. Every other attribute stays on the host, including `id`, `slot`, `part`, `exportparts`, `hidden`, `role`, `tabindex`, `data-*`, and the structural `aria-live`, `aria-atomic`, `aria-relevant`, `aria-busy`, `aria-owns`, `aria-activedescendant`, and `aria-flowto`. The root owns the role, accessible name, and focus stop.",
          'Because the host keeps its copy, assistive technology and test selectors can see a mirrored name or description on both elements. In tests, query by role, as in `getByRole("button", { name: "Save" })`, not by label.',
          'The Web Component reads host attributes on connect and observes every mirrored name afterward. `disabled` is true whenever the attribute is present, even as `disabled="false"`. Adding, changing, or removing a mirrored attribute on the host, through any DOM API, reaches the root before the call returns. Attributes supplied by the slotted child at adoption take precedence.',
          "The root's native click bubbles through the Web Component host once. The host never redispatches it. Calling `host.click()` calls `click()` on the rendered button or slotted root once when enabled and does nothing when disabled.",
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
      form: {
        attributes: ["form", "name", "value"],
        defaultType: "button",
        type: "type",
      },
      keyboard: "native",
      slot: {
        attributePrecedence: "child",
        prop: "asChild",
        targets: {
          solid: "child-element",
          svelte: "snippet-with-root-props",
          vue: "default-slot-vnode",
          wc: "light-dom-element",
        },
      },
      tag: "button",
      targets: {
        solid: "direct-button",
        svelte: "direct-button",
        vue: "direct-button",
        wc: {
          attributes: {
            disabled: "presence",
            mirror: [
              "disabled",
              "type",
              "form",
              "name",
              "value",
              "title",
              "popovertarget",
              "popovertargetaction",
              "commandfor",
              "command",
              "formaction",
              "formmethod",
              "formenctype",
              "formnovalidate",
              "formtarget",
              "autofocus",
              "aria-label",
              "aria-labelledby",
              "aria-describedby",
              "aria-description",
              "aria-pressed",
              "aria-expanded",
              "aria-haspopup",
              "aria-controls",
              "aria-current",
              "aria-disabled",
              "aria-hidden",
              "aria-keyshortcuts",
              "aria-roledescription",
              "aria-details",
            ],
            mirroredRemoval: "clear-mirror",
            observe: "observed-attributes",
          },
          click: {
            dispatch: "native-bubble-only",
            hostClick: "forward-to-root-once",
            whenDisabled: "no-op",
          },
          host: "non-interactive",
          root: "light-dom-button",
        },
      },
      unstyled: "unstyled",
    },
  },
} as const satisfies ComponentDefinition<typeof contract>;
