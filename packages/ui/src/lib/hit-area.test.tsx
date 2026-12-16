import { render, screen } from "@testing-library/react";
import postcss, { type Root } from "postcss";
import tailwindcss from "tailwindcss";
import { describe, expect, it } from "vitest";

import localConfig from "../../tailwind.config";
import { Button } from "../components/atoms/button/button";
import { ButtonGroup } from "../components/atoms/button-group/button-group";
import { Checkbox } from "../components/atoms/checkbox/checkbox";
import {
  RadioGroup,
  RadioGroupItem,
} from "../components/atoms/radio-group/radio-group";
import { Rating } from "../components/atoms/rating/rating";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "../components/atoms/segmented-control/segmented-control";
import { Slider } from "../components/atoms/slider/slider";
import { Switch } from "../components/atoms/switch/switch";
import { Tabs, TabsList, TabsTrigger } from "../components/atoms/tabs/tabs";
import { Toggle } from "../components/atoms/toggle/toggle";
import { Toolbar } from "../components/atoms/toolbar/toolbar";
import { Calendar } from "../components/molecules/calendar/calendar";
import {
  ToggleGroup,
  ToggleGroupItem,
} from "../components/molecules/toggle-group/toggle-group";

import {
  HIT_AREA,
  HIT_AREA_24,
  HIT_AREA_24_RADIO_CHILD,
  HIT_AREA_DENSE,
  HIT_AREA_SELF,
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

async function compile(
  html: string,
  stylesheet = "@tailwind utilities;",
): Promise<Root> {
  const result = await postcss([
    tailwindcss({
      ...localConfig,
      content: [{ extension: "html", raw: html }],
    }),
  ]).process(stylesheet, { from: undefined });

  return postcss.parse(result.css);
}

/** The compiled CSS for `html` on one line. */
async function flatCss(html: string): Promise<string> {
  const root = await compile(html);

  return root.toString().replaceAll(/\s+/g, " ");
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
      const owners = absoluteBoxOwners(
        await compile(
          renderedClasses(),
          "@tailwind components; @tailwind utilities;",
        ),
      );

      expect(owners.some((selector) => element.matches(selector))).toBe(true);
    },
  );

  it("compiles to a transparent, centred ::after box with a 24 px fallback for --target-min", async () => {
    const css = await compile(
      `<i class="${HIT_AREA}">`,
      "@tailwind components;",
    );
    const declarations: Record<string, string> = {};
    css.walkRules(".ui-hit-area::after", (rule) => {
      rule.walkDecls((decl) => {
        declarations[decl.prop] = decl.value.trim();
      });
    });

    expect(declarations).toEqual({
      content: '""',
      height: "100%",
      left: "50%",
      "min-height": "var(--target-min, 1.5rem)",
      "min-width": "var(--target-min, 1.5rem)",
      position: "absolute",
      top: "50%",
      transform: "translate(-50%, -50%)",
      width: "100%",
    });
  });
});

describe("HIT_AREA_24", () => {
  it("compiles to a fixed 24 px box, whatever the input mode", async () => {
    const rules = await flatCss(
      `<i class="${HIT_AREA_24} ${HIT_AREA_24_RADIO_CHILD}">`,
    );

    expect(rules).toMatch(
      /\.after\\:min-h-6::after \{[^}]*min-height: 1\.5rem/,
    );
    expect(rules).toMatch(/\.after\\:min-w-6::after \{[^}]*min-width: 1\.5rem/);
    expect(rules).toMatch(/>\[role=radio\]::after \{[^}]*min-height: 1\.5rem/);
    expect(rules).not.toMatch(/--target-min/);
  });
});

describe("HIT_AREA_DENSE", () => {
  it("sets --target-min to the pointer size and draws nothing", async () => {
    const declarations: string[] = [];
    const root = await compile(`<i class="${HIT_AREA_DENSE}">`);
    root.walkRules((rule) => {
      if (rule.selector.includes("target-min")) {
        rule.walkDecls((decl) => {
          declarations.push(`${decl.prop}: ${decl.value.trim()}`);
        });
      }
    });

    expect(declarations).toEqual([
      "--target-min: var(--size-target-pointer,1.5rem)",
    ]);
  });

  it("is on the root of Calendar, ToggleGroup, Toolbar and ButtonGroup", () => {
    render(
      <>
        <Calendar data-testid="Calendar" defaultMonth={new Date(2026, 0, 1)} />
        <ToggleGroup
          aria-label="Marks"
          data-testid="ToggleGroup"
          type="multiple"
        >
          <ToggleGroupItem value="b">B</ToggleGroupItem>
        </ToggleGroup>
        <Toolbar aria-label="Edit" data-testid="Toolbar" />
        <ButtonGroup data-testid="ButtonGroup" />
      </>,
    );

    ["Calendar", "ToggleGroup", "Toolbar", "ButtonGroup"].forEach((name) => {
      expect(screen.getByTestId(name).className.split(" "), name).toContain(
        HIT_AREA_DENSE,
      );
    });
  });
});

describe("HIT_AREA_SELF", () => {
  it("lays a box over the control's own box, with no transform", async () => {
    const root = await compile(`<i class="${HIT_AREA_SELF}">`);
    const declarations: string[] = [];
    root.walkRules((rule) => {
      if (rule.selector.includes("::after")) {
        rule.walkDecls((decl) => {
          declarations.push(`${decl.prop}: ${decl.value.trim()}`);
        });
      }
    });

    expect(declarations).toEqual(
      expect.arrayContaining(["position: absolute", "inset: 0px"]),
    );
    expect(
      declarations.filter((declaration) =>
        /^(transform|translate|min-height|min-width)/.test(declaration),
      ),
    ).toEqual([]);
  });

  it("is on every tab and segment", () => {
    render(
      <>
        <Tabs defaultValue="a">
          <TabsList aria-label="Tabs">
            <TabsTrigger value="a">Tab</TabsTrigger>
          </TabsList>
        </Tabs>
        <SegmentedControl aria-label="Segments" defaultValue="a">
          <SegmentedControlItem value="a">Segment</SegmentedControlItem>
        </SegmentedControl>
      </>,
    );

    [
      screen.getByRole("tab", { name: "Tab" }),
      screen.getByRole("radio", { name: "Segment" }),
    ].forEach((control) => {
      expect(control.className.split(" ")).toEqual(
        expect.arrayContaining(HIT_AREA_SELF.split(" ")),
      );
    });
  });
});
