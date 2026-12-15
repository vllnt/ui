import { createRequire } from "node:module";

import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { Badge } from "../../../src/components/atoms/badge/badge.tsx";
import { Button } from "../../../src/components/atoms/button/button.tsx";
import { Heading } from "../../../src/components/atoms/heading/heading.tsx";
import { additionalCases } from "../parity/additional-cases.ts";
import { cases as badgeCases } from "../parity/cases.ts";
import type { BadgeInput } from "../parity/contract.ts";

/** The `<a>` an as-child Button receives as its content. */
export interface ChildSpec {
  attrs: Record<string, string>;
  className?: string;
  style?: Record<string, string>;
  text: string;
}

/** One input in no framework's terms. Each target maps it to its own component call. */
export interface Spec {
  component: "Badge" | "Button" | "Heading";
  /** What a caller passes to the component, with `className` for the class. */
  props: Record<string, unknown>;
  children: string;
  /** Present when the Button is as-child: this element is its content in place of `children`. */
  child?: ChildSpec;
}

/** One input rendered by the React reference and, through its spec, by a generated component. */
export interface Unit {
  id: string;
  react: ReactElement;
  spec: Spec;
}

const { JSDOM }: { JSDOM: new () => { window: { document: Document } } } = createRequire(import.meta.url)("jsdom");

/** A Badge input as the parity fixtures mount it. */
export function badgeUnit(id: string, input: BadgeInput): Unit {
  const { attrs, children, className, ...props } = input;
  return {
    id,
    react: createElement(Badge, { ...attrs, ...props, className, children }),
    spec: { component: "Badge", props: { ...attrs, ...props, className }, children },
  };
}

const rootAttributes: Record<string, string> = { id: "root", "data-from": "root", "aria-label": "Open" };
const childAttributes: Record<string, string> = { id: "child", "data-from": "child", href: "#details" };

const extraUnits: Unit[] = [
  {
    id: "button/unstyled-without-class",
    react: createElement(Button, { variant: "unstyled", type: "button" }, "Bare"),
    spec: { component: "Button", props: { variant: "unstyled" }, children: "Bare" },
  },
  {
    id: "slot/merged-attributes",
    react: createElement(
      Button,
      { ...rootAttributes, className: "from-root", style: { color: "blue", margin: "1px" }, variant: "link", asChild: true },
      createElement("a", { ...childAttributes, className: "from-child", style: { color: "red" } }, "Details"),
    ),
    spec: {
      component: "Button",
      props: { ...rootAttributes, className: "from-root", style: { color: "blue", margin: "1px" }, variant: "link", asChild: true },
      children: "Details",
      child: { attrs: childAttributes, className: "from-child", style: { color: "red" }, text: "Details" },
    },
  },
  {
    id: "slot/unstyled-link-without-class",
    react: createElement(Button, { asChild: true, variant: "unstyled" }, createElement("a", { href: "#details" }, "Bare")),
    spec: {
      component: "Button",
      props: { asChild: true, variant: "unstyled" },
      children: "Bare",
      child: { attrs: { href: "#details" }, text: "Bare" },
    },
  },
  {
    id: "slot/disabled-link",
    react: createElement(Button, { asChild: true, disabled: true, variant: "link" }, createElement("a", { href: "#details" }, "Unavailable")),
    spec: {
      component: "Button",
      props: { asChild: true, disabled: true, variant: "link" },
      children: "Unavailable",
      child: { attrs: { href: "#details" }, text: "Unavailable" },
    },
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
          spec: { component: "Heading", props: { ...attrs, className, level: input.level, size: input.headingSize }, children },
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
        spec: {
          component: "Button",
          props: { ...attrs, className, size, variant, disabled, asChild: link },
          children,
          ...(link && { child: { attrs: { href: "#details" }, text: children } }),
        },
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

function describe(node: Node, comments: boolean): string {
  if (!isElement(node)) return `#${node.nodeType}:${node.textContent}`;
  const attributes = [...node.attributes]
    .map(({ name, value }) => `${name}=${JSON.stringify(name === "style" ? declarations(value) : value)}`)
    .sort();
  return `<${node.localName} ${attributes.join(" ")}>${describeAll(node.childNodes, comments).join("")}</${node.localName}>`;
}

function describeAll(nodes: Iterable<Node>, comments: boolean) {
  return [...nodes].filter((node) => comments || node.nodeType !== 8).map((node) => describe(node, comments));
}

const parser = new JSDOM().window.document;

/**
 * Markup in a form that ignores attribute order and the spelling of style declarations, and nothing else.
 * A framework that marks its anchors with comments passes `comments: false`.
 * One that adds marks to its elements passes `normalize`, which edits each parsed element first.
 */
export function canonical(
  markup: string,
  { comments = true, normalize }: { comments?: boolean; normalize?: (element: Element) => void } = {},
) {
  const template = parser.createElement("template");
  template.innerHTML = markup;
  if (normalize) template.content.querySelectorAll("*").forEach(normalize);
  return describeAll(template.content.childNodes, comments);
}
