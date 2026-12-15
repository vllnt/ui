import { createRequire } from "node:module";

import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { Badge } from "../../../../src/components/atoms/badge/badge.tsx";
import { Button } from "../../../../src/components/atoms/button/button.tsx";
import { Heading } from "../../../../src/components/atoms/heading/heading.tsx";
import { additionalCases } from "../../parity/additional-cases.ts";
import { cases as badgeCases } from "../../parity/cases.ts";
import type { BadgeInput } from "../../parity/contract.ts";
import type { VueBundle } from "./harness.ts";

/** One input rendered by the React reference and by the generated Vue component. */
export interface Unit {
  id: string;
  react: ReactElement;
  vue(bundle: VueBundle): unknown;
}

const { JSDOM }: { JSDOM: new () => { window: { document: Document } } } = createRequire(import.meta.url)("jsdom");

/** A Badge input as the parity fixtures mount it. */
export function badgeUnit(id: string, input: BadgeInput): Unit {
  const { attrs, children, className, ...props } = input;
  return {
    id,
    react: createElement(Badge, { ...attrs, ...props, className, children }),
    vue: ({ Badge: component, h }) => h(component, { ...attrs, ...props, class: className }, () => children),
  };
}

const rootAttributes: Record<string, string> = { id: "root", "data-from": "root", "aria-label": "Open" };
const childAttributes: Record<string, string> = { id: "child", "data-from": "child", href: "#details" };

const extraUnits: Unit[] = [
  {
    id: "button/unstyled-without-class",
    react: createElement(Button, { variant: "unstyled", type: "button" }, "Bare"),
    vue: ({ Button: component, h }) => h(component, { variant: "unstyled" }, () => "Bare"),
  },
  {
    id: "slot/merged-attributes",
    react: createElement(
      Button,
      { ...rootAttributes, className: "from-root", style: { color: "blue", margin: "1px" }, variant: "link", asChild: true },
      createElement("a", { ...childAttributes, className: "from-child", style: { color: "red" } }, "Details"),
    ),
    vue: ({ Button: component, h }) => h(
      component,
      { ...rootAttributes, class: "from-root", style: { color: "blue", margin: "1px" }, variant: "link", asChild: true },
      () => h("a", { ...childAttributes, class: "from-child", style: { color: "red" } }, "Details"),
    ),
  },
  {
    id: "slot/unstyled-link-without-class",
    react: createElement(Button, { asChild: true, variant: "unstyled" }, createElement("a", { href: "#details" }, "Bare")),
    vue: ({ Button: component, h }) => h(component, { asChild: true, variant: "unstyled" }, () => h("a", { href: "#details" }, "Bare")),
  },
  {
    id: "slot/disabled-link",
    react: createElement(Button, { asChild: true, disabled: true, variant: "link" }, createElement("a", { href: "#details" }, "Unavailable")),
    vue: ({ Button: component, h }) => h(component, { asChild: true, disabled: true, variant: "link" }, () => h("a", { href: "#details" }, "Unavailable")),
  },
];

/** The 173 Badge cases and the Heading and Button cases the renderers mount, then the as-child merges and an unstyled button with no class. */
export function units(): Unit[] {
  return [
    ...badgeCases.map(({ id, input }) => badgeUnit(id, input)),
    ...additionalCases.map(({ id, input }): Unit => {
      const { attrs, children, className } = input;
      if (input.component === "heading") {
        return {
          id,
          react: createElement(Heading, { ...attrs, className, level: input.level, size: input.headingSize }, children),
          vue: ({ Heading: component, h }) => h(component, { ...attrs, class: className, level: input.level, size: input.headingSize }, () => children),
        };
      }
      const { disabled, link, size, variant } = input;
      return {
        id,
        react: createElement(
          Button,
          { ...attrs, className, size, variant, disabled, asChild: link, ...(!link && { type: "button" }) },
          link ? createElement("a", { href: "#details" }, children) : children,
        ),
        vue: ({ Button: component, h }) => h(
          component,
          { ...attrs, class: className, size, variant, disabled, asChild: link },
          () => link ? h("a", { href: "#details" }, children) : children,
        ),
      };
    }),
    ...extraUnits,
  ];
}

/** The static markup of the React reference. */
export function referenceMarkup({ react }: Unit) {
  return renderToStaticMarkup(react);
}

function isElement(node: Node): node is Element {
  return node.nodeType === 1;
}

function declarations(style: string) {
  return style.split(";").map((declaration) => declaration.replace(/\s*:\s*/, ":").trim()).filter(Boolean).sort().join(";");
}

function describe(node: Node): string {
  if (!isElement(node)) return `#${node.nodeType}:${node.textContent}`;
  const attributes = [...node.attributes]
    .map(({ name, value }) => `${name}=${JSON.stringify(name === "style" ? declarations(value) : value)}`)
    .sort();
  return `<${node.localName} ${attributes.join(" ")}>${[...node.childNodes].map(describe).join("")}</${node.localName}>`;
}

const parser = new JSDOM().window.document;

/** Markup in a form that ignores attribute order and the spelling of style declarations, and nothing else. */
export function canonical(markup: string) {
  const template = parser.createElement("template");
  template.innerHTML = markup;
  return [...template.content.childNodes].map(describe);
}
