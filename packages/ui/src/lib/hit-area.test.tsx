import { render, screen } from "@testing-library/react";
import postcss, { type Root } from "postcss";
import tailwindcss from "tailwindcss";
import { describe, expect, it } from "vitest";

import localConfig from "../../tailwind.config";
import { Button } from "../components/atoms/button/button";
import { Checkbox } from "../components/atoms/checkbox/checkbox";
import {
  RadioGroup,
  RadioGroupItem,
} from "../components/atoms/radio-group/radio-group";
import { Rating } from "../components/atoms/rating/rating";
import { Slider } from "../components/atoms/slider/slider";
import { Switch } from "../components/atoms/switch/switch";
import { Toggle } from "../components/atoms/toggle/toggle";

import {
  HIT_AREA,
  HIT_AREA_24,
  HIT_AREA_24_RADIO_CHILD,
  HIT_AREA_RADIO_CHILD,
} from "./hit-area";

/*
 * WCAG 2.5.8: a pointer target is at least 24 x 24 CSS px, and the input mode
 * raises it to 44 (touch) or 60 (spatial) through --target-min. Each control
 * carries a transparent ::after box of at least that size. jsdom has no layout, so
 * the tests compile the Tailwind CSS for the rendered markup, check the box it
 * describes and check which element owns it; a real browser measured the hit
 * areas and clicked them.
 */

/** The element a pointer lands on for each control. */
function controls(): Record<string, HTMLElement> {
  render(
    <>
      <Checkbox aria-label="Checkbox" />
      <RadioGroup>
        <RadioGroupItem aria-label="Radio" value="a" />
      </RadioGroup>
      <Switch aria-label="Switch" />
      <Slider aria-label="Slider" defaultValue={[10]} />
      <Rating label="Stars" />
      <Button>Button</Button>
      <Toggle aria-label="Toggle">T</Toggle>
    </>,
  );
  const thumb = screen.getByRole("slider").parentElement;
  const star = screen.getAllByRole("radio", { name: /star/i })[0];
  if (!thumb || !star) {
    throw new Error("slider thumb or star not found");
  }

  return {
    button: screen.getByRole("button", { name: "Button" }),
    checkbox: screen.getByRole("checkbox", { name: "Checkbox" }),
    radio: screen.getByRole("radio", { name: "Radio" }),
    star,
    switch: screen.getByRole("switch", { name: "Switch" }),
    thumb,
    toggle: screen.getByRole("button", { name: "Toggle" }),
  };
}

/** The class attributes of the page as raw HTML, because innerHTML escapes `&` and `>` in them. */
function renderedClasses(): string {
  return [...document.body.querySelectorAll("[class]")]
    .map((node) => `<i class="${node.getAttribute("class")}">`)
    .join("");
}

async function compile(html: string): Promise<Root> {
  const result = await postcss([
    tailwindcss({
      ...localConfig,
      content: [{ extension: "html", raw: html }],
    }),
  ]).process("@tailwind utilities;", { from: undefined });

  return postcss.parse(result.css);
}

/** Selectors of the generated rules that make an ::after box absolute. */
function absoluteBoxOwners(root: Root): string[] {
  const owners: string[] = [];
  root.walkRules((rule) => {
    const isAbsoluteBox =
      rule.selector.endsWith("::after") &&
      rule.nodes.some(
        (node) =>
          node.type === "decl" &&
          node.prop === "position" &&
          node.value === "absolute",
      );
    if (isAbsoluteBox) {
      owners.push(rule.selector.replace(/::after$/, ""));
    }
  });

  return owners;
}

describe("HIT_AREA", () => {
  it.each(["button", "checkbox", "radio", "switch", "thumb", "star", "toggle"])(
    "puts a box on the element the pointer lands on, the %s",
    async (name) => {
      const element = controls()[name];
      const owners = absoluteBoxOwners(await compile(renderedClasses()));

      expect(owners.some((selector) => element.matches(selector))).toBe(true);
    },
  );

  it("compiles to a transparent, centred ::after box of at least --target-min, 24 px without the theme", async () => {
    const css = await compile(
      `<i class="${HIT_AREA} ${HIT_AREA_RADIO_CHILD}">`,
    );
    const rules = css.toString().replaceAll(/\s+/g, " ");
    const target = String.raw`var\(--target-min,\s?1\.5rem\)`;

    expect(rules).toMatch(
      /\.after\\:absolute::after \{[^}]*position: absolute/,
    );
    expect(rules).toMatch(
      new RegExp(String.raw`::after \{[^}]*min-height: ${target}`),
    );
    expect(rules).toMatch(
      new RegExp(String.raw`::after \{[^}]*min-width: ${target}`),
    );
    expect(rules).toMatch(/\.after\\:size-full::after \{[^}]*height: 100%/);
    expect(rules).toMatch(
      new RegExp(
        String.raw`>\[role=radio\]::after \{[^}]*min-height: ${target}`,
      ),
    );
    expect(rules).not.toMatch(/background|content: "[^"]/);
  });

  it("keeps the deprecated 24 names as the same classes", () => {
    expect(HIT_AREA_24).toBe(HIT_AREA);
    expect(HIT_AREA_24_RADIO_CHILD).toBe(HIT_AREA_RADIO_CHILD);
  });
});
