import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";

import type { ContractProps } from "@vllnt/ui-core";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { definition } from "../../src/components/atoms/badge/badge.definition.ts";
import { badgeRecipe } from "../../src/components/atoms/badge/badge.recipe.ts";
import { definition as buttonDefinition } from "../../src/components/atoms/button/button.definition.ts";
import { buttonRecipe } from "../../src/components/atoms/button/button.recipe.ts";
import { Button } from "../../src/components/atoms/button/button.tsx";
import { definition as headingDefinition } from "../../src/components/atoms/heading/heading.definition.ts";
import { headingSize } from "../../src/components/atoms/heading/heading.recipe.ts";
import { cn } from "../../src/lib/utils.ts";
import { cva } from "../../src/lib/variants.ts";
import { loadDefinitions } from "../lib/definition-generator.ts";
import { buildRendererModel } from "./model.ts";
import { codeLiteral } from "./targets/wc/generate.ts";

const { contract, webRender } = definition;

test("escapes reserved characters in emitted WC literals without changing the data", () => {
  const value = { text: "</>\u2028\u2029", path: "./badge.js", quote: '"', backslash: "\\" };
  const encoded = codeLiteral(value);
  assert.doesNotMatch(encoded, /[<>/\u2028\u2029]/u);
  assert.deepEqual(JSON.parse(encoded), value);
});

function scratch(context: TestContext): string {
  const directory = mkdtempSync(join(tmpdir(), "renderer-model-"));
  context.after(() => rmSync(directory, { force: true, recursive: true }));
  return directory;
}

test("discovers Badge, Button and Heading and binds their source recipes", async () => {
  const definitions = await loadDefinitions(join(import.meta.dirname, "../../src/components"));
  const models = definitions.flatMap(({ renderer }) => renderer ? [renderer] : []);
  assert.deepEqual(models.map(({ id }) => id), ["badge", "button", "heading"]);
  assert.equal(models[0]?.recipe, badgeRecipe);
  assert.deepEqual(models[0]?.webRender, {
    root: "span",
    content: "children",
    leading: {
      when: "dot",
      tag: "span",
      style: "statusDot",
      attrs: { "data-badge-dot": "", "aria-hidden": "true" },
    },
  });
  assert.equal(models[0]?.props.variant?.default, undefined);
  assert.deepEqual(models[1]?.webRender, buttonDefinition.webRender);
  assert.equal(models[1]?.recipe.variants, buttonRecipe.variants);
  assert.equal(models[1]?.props.children?.type, "node");
  assert.equal(models[1]?.props.asChild?.default, false);
  assert.equal(models[1]?.props.disabled?.default, false);
  assert.equal(models[1]?.props.type?.default, undefined);
  assert.deepEqual(models[1]?.props.type?.values, ["button", "submit", "reset"]);
  assert.ok(models[1]?.props.variant?.values?.includes("unstyled"));
  assert.deepEqual(models[2]?.webRender, headingDefinition.webRender);
  assert.equal(models[2]?.recipe.variants.size, headingSize);
  assert.equal(models[2]?.props.level?.default, 2);
  assert.equal(models[2]?.props.size?.default, undefined);
});

test("accepts an omitted leading part and uses the effective web props", () => {
  const { props } = buildRendererModel("badge", {
    ...contract,
    props: { ...contract.props, dot: { ...contract.props.dot, default: true } },
    platforms: {
      web: { props: { dot: contract.props.dot } },
      native: { props: { dot: { ...contract.props.dot, default: true } } },
    },
  }, { root: "span", content: "children" });
  assert.deepEqual(props, contract.props);
});

const invalidShapes: readonly [string, unknown, RegExp][] = [
  ["unknown part", { ...webRender, trailing: webRender.leading }, /webRender: Unrecognized key: "trailing"/],
  ["unsupported root", { ...webRender, root: "div" }, /webRender\.root: Invalid input/],
  ["missing content slot", { root: "span" }, /webRender\.content: Invalid input/],
];

for (const [name, input, message] of invalidShapes) {
  test(`rejects ${name}`, () => {
    assert.throws(() => buildRendererModel("badge", contract, input), message);
  });
}

const { contract: headingContract, webRender: headingRender } = headingDefinition;
const { contract: buttonContract, webRender: buttonRender } = buttonDefinition;

test("resolves Button model classes in React order for every styling case", () => {
  const { recipe } = buildRendererModel("button", buttonContract, buttonRender);
  const styled = cva(recipe.base, recipe as typeof buttonRecipe);
  const { size: sizes, variant: variants } = buttonContract.platforms.web.props;
  const callerClasses = [
    undefined,
    "px-2 bg-secondary focus-visible:ring-0 disabled:opacity-100",
  ];

  for (const variant of [undefined, ...variants.values]) {
    for (const size of [undefined, ...sizes.values]) {
      for (const disabled of [undefined, false, true]) {
        for (const className of callerClasses) {
          const props = { className, disabled, size, variant };
          const html = renderToStaticMarkup(createElement(Button, props));
          const reactClasses = / class="([^"]*)"/.exec(html)?.[1] ?? "";
          const modelClasses = cn(
            variant === "unstyled" ? className : styled({ className, size, variant }),
          );
          assert.equal(modelClasses.replaceAll("&", "&amp;"), reactClasses, JSON.stringify(props));
        }
      }
    }
  }
});

test("documents Button's omitted React type without overriding its native behavior", () => {
  const html = renderToStaticMarkup(createElement(Button));
  assert.doesNotMatch(html, /\btype=/);
  assert.equal(Reflect.get(buttonContract.platforms.web.props.type, "default"), undefined);
  const docs = readFileSync(new URL("../../src/components/atoms/button/button.mdx", import.meta.url), "utf8");
  assert.match(docs, /^\| `type` .* \| No \| - \|/m);
  const metadata = readFileSync(new URL("../../src/components/atoms/button/props.json", import.meta.url), "utf8");
  const type = JSON.parse(metadata).find((prop: { name: string }) => prop.name === "type");
  assert.ok(type);
  assert.equal(type.defaultValue, undefined);
});

test("carries Button's native roots and Web Component attribute ownership", () => {
  const { webRender: { root } } = buildRendererModel("button", buttonContract, buttonRender);
  assert.ok(typeof root === "object" && "tag" in root);
  const { wc, ...directTargets } = root.targets;
  assert.deepEqual(directTargets, {
    solid: "direct-button",
    svelte: "direct-button",
    vue: "direct-button",
  });
  assert.equal(wc.host, "non-interactive");
  assert.equal(wc.root, "light-dom-button");
  assert.deepEqual(wc.attributes, {
    disabled: "presence",
    mirror: [
      "disabled", "type", "form", "name", "value", "title",
      "popovertarget", "popovertargetaction", "commandfor", "command",
      "formaction", "formmethod", "formenctype", "formnovalidate", "formtarget", "autofocus",
      "aria-label", "aria-labelledby", "aria-describedby", "aria-description", "aria-pressed", "aria-expanded",
      "aria-haspopup", "aria-controls", "aria-current", "aria-disabled", "aria-hidden", "aria-keyshortcuts",
      "aria-roledescription", "aria-details",
    ],
    mirroredRemoval: "clear-mirror",
    observe: "observed-attributes",
  });
  const hostOnly = ["id", "slot", "part", "exportparts", "hidden", "role", "tabindex", "aria-live", "aria-atomic",
    "aria-relevant", "aria-busy", "aria-owns", "aria-activedescendant", "aria-flowto"];
  assert.deepEqual(wc.attributes.mirror.filter((name) => hostOnly.includes(name) || /[*]/.test(name)), []);
  assert.equal(root.slot.attributePrecedence, "child");
  assert.equal(root.form.defaultType, "button");
});

test("requires one native Web Component activation per enabled click and none for disabled host clicks", () => {
  const { webRender: { root } } = buildRendererModel("button", buttonContract, buttonRender);
  assert.ok(typeof root === "object" && "tag" in root);
  assert.deepEqual(root.targets.wc.click, {
    dispatch: "native-bubble-only",
    hostClick: "forward-to-root-once",
    whenDisabled: "no-op",
  });
});

test("rejects Web Component click policies that redispatch, forward twice or activate when disabled", () => {
  const { root } = buttonRender;
  const { wc } = root.targets;
  for (const click of [
    undefined,
    { ...wc.click, dispatch: "bubble-and-redispatch" },
    { ...wc.click, hostClick: "forward-to-root-twice" },
    { ...wc.click, whenDisabled: "forward" },
  ]) {
    assert.throws(() => buildRendererModel("button", buttonContract, {
      ...buttonRender,
      root: { ...root, targets: { ...root.targets, wc: { ...wc, click } } },
    }), /webRender\.root: Invalid input/, JSON.stringify(click));
  }
});

test("rejects button roots missing native semantics or a target slot binding", () => {
  const { root } = buttonRender;
  const { solid: _solid, ...otherSlots } = root.slot.targets;
  for (const override of [
    { tag: "div" },
    { keyboard: "synthetic" },
    { disabled: "aria-only" },
    { form: { ...root.form, attributes: ["name", "value"] } },
    { form: { ...root.form, defaultType: "submit" } },
    { slot: { ...root.slot, targets: otherSlots } },
    { slot: { ...root.slot, attributePrecedence: "host" } },
    { targets: { ...root.targets, vue: "wrapper" } },
    { unstyled: "ghost" },
  ]) {
    assert.throws(() => buildRendererModel("button", buttonContract, {
      ...buttonRender,
      root: { ...root, ...override },
    }), /webRender\.root: Invalid input/);
  }
});

test("rejects Web Component hosts that cannot forward attributes throughout their lifetime", () => {
  const { root } = buttonRender;
  const { wc } = root.targets;
  for (const override of [
    { host: "button-role" },
    { root: "shadow-dom-button" },
    { attributes: { ...wc.attributes, mirror: wc.attributes.mirror.slice(1) } },
    { attributes: { ...wc.attributes, mirror: wc.attributes.mirror.filter((name) => name !== "title") } },
    { attributes: { ...wc.attributes, mirror: wc.attributes.mirror.filter((name) => name !== "popovertarget") } },
    { attributes: { ...wc.attributes, mirror: wc.attributes.mirror.filter((name) => name !== "aria-label") } },
    { attributes: { ...wc.attributes, mirror: [...wc.attributes.mirror.slice(0, -1), "aria-*"] } },
    { attributes: { ...wc.attributes, mirror: [...wc.attributes.mirror, "aria-live"] } },
    { attributes: { ...wc.attributes, mirror: [...wc.attributes.mirror, "data-*"] } },
    { attributes: { ...wc.attributes, mirror: [...wc.attributes.mirror, "id"] } },
    { attributes: { ...wc.attributes, disabled: "string-value" } },
    { attributes: { ...wc.attributes, mirroredRemoval: "keep-value" } },
    { attributes: { ...wc.attributes, observe: "host-attribute-mutations" } },
    { attributes: { ...wc.attributes, observe: "connect-only" } },
  ]) {
    assert.throws(() => buildRendererModel("button", buttonContract, {
      ...buttonRender,
      root: { ...root, targets: { ...root.targets, wc: { ...wc, ...override } } },
    }), /webRender\.root: Invalid input/, JSON.stringify(override));
  }
  assert.throws(() => buildRendererModel("button", buttonContract, {
    ...buttonRender,
    root: { ...root, targets: { ...root.targets, wc: { ...wc, attributes: { ...wc.attributes, move: ["aria-*", "data-*"] } } } },
  }), /webRender\.root\.targets\.wc\.attributes: Unrecognized key: "move"/);
});

test("rejects button contracts that drift from the root or recipe", () => {
  const { web } = buttonContract.platforms;
  const { props } = web;
  const invalidProps: readonly [ContractProps, RegExp][] = [
    [{ children: { ...props.children, type: "text" } }, /needs a node children prop/],
    [{ asChild: { ...props.asChild, default: true } }, /needs boolean asChild and disabled props/],
    [{ disabled: { ...props.disabled, type: "text" } }, /needs boolean asChild and disabled props/],
    [{ type: { ...props.type, default: "button" } }, /React omits the button type by default/],
    [{ type: { ...props.type, values: ["button", "submit"] } }, /needs the button, submit and reset types/],
    [{ variant: { ...props.variant, values: props.variant.values.filter((value) => value !== "unstyled") } }, /recipe values for "variant" must match/],
    [{ size: { ...props.size, default: "lg" } }, /recipe default for "size" must match/],
  ];
  for (const [override, message] of invalidProps) {
    assert.throws(() => buildRendererModel("button", {
      ...buttonContract,
      platforms: { web: { ...web, props: { ...props, ...override } } },
    }, buttonRender), message);
  }
});

test("rejects heading roots outside the closed model", () => {
  for (const root of ["h3", { tag: "h3" }, { headingLevel: 2 }]) {
    assert.throws(
      () => buildRendererModel("heading", headingContract, { ...headingRender, root }),
      /webRender\.root: Invalid input/,
    );
  }
  assert.throws(
    () => buildRendererModel("heading", headingContract, {
      ...headingRender,
      root: { headingLevel: "level", prefix: "div" },
    }),
    /webRender\.root: Unrecognized key: "prefix"/,
  );
  assert.throws(
    () => buildRendererModel("heading", headingContract, { ...headingRender, root: "span" }),
    /web prop "level" is missing from the recipe/,
  );
  assert.throws(
    () => buildRendererModel("heading", headingContract, { ...headingRender, root: { headingLevel: "unknown" } }),
    /root\.headingLevel must name a numeric web contract enum/,
  );
});

test("rejects level enums that cannot select exactly h1 through h6", () => {
  for (const values of [[1, 2, 3, 4, 5], [1, 2, 3, 4, 5, 7], [1, 2, 3, 4, 5, 5], ["1", "2", "3", "4", "5", "6"]]) {
    assert.throws(() => buildRendererModel("heading", {
      ...headingContract,
      props: { level: { ...headingContract.props.level, values } },
    }, headingRender), /root\.headingLevel must name a numeric web contract enum/);
  }
});

test("rejects missing, out-of-range and string heading defaults", () => {
  const { default: _default, ...level } = headingContract.props.level;
  for (const override of [level, { ...level, default: 0 }, { ...level, default: "2" }]) {
    assert.throws(() => buildRendererModel("heading", {
      ...headingContract,
      props: { level: override },
    }, headingRender), /root\.headingLevel needs a numeric contract default/);
  }
});

test("rejects size values that differ from the numeric recipe scales", () => {
  const { web } = headingContract.platforms;
  assert.throws(() => buildRendererModel("heading", {
    ...headingContract,
    platforms: { web: { props: { size: { ...web.props.size, values: ["1", "2", "3", "4", "5", "6"] } } } },
  }, headingRender), /recipe values for "size" must match the web contract/);
});

const invalidLeadingParts: readonly [string, object, RegExp][] = [
  ["unknown leading field", { render: "dot" }, /webRender\.leading: Unrecognized key: "render"/],
  ["unsupported leading tag", { tag: "button" }, /webRender\.leading\.tag/],
  ["unsupported leading style", { style: "other" }, /webRender\.leading\.style/],
  ["unsafe attribute", { attrs: { ...webRender.leading.attrs, onclick: "activate" } }, /leading\.attrs: Expected only data attributes/],
  ["non-string attribute", { attrs: { ...webRender.leading.attrs, "data-badge-dot": true } }, /leading\.attrs\.data-badge-dot/],
  ["visible decoration", { attrs: { "aria-hidden": "false" } }, /leading\.attrs\.aria-hidden/],
  ["unknown condition prop", { when: "hidden" }, /leading\.when must name a boolean web contract prop.*hidden/],
  ["non-boolean condition prop", { when: "tone" }, /leading\.when must name a boolean web contract prop.*tone/],
];

for (const [name, override, message] of invalidLeadingParts) {
  test(`rejects ${name}`, () => {
    const input = { ...webRender, leading: { ...webRender.leading, ...override } };
    assert.throws(() => buildRendererModel("badge", contract, input), message);
  });
}

test("rejects an unknown own attribute even when schema parsing would discard it", () => {
  const attrs: unknown = JSON.parse('{"aria-hidden":"true","__proto__":"unexpected"}');
  const input = { ...webRender, leading: { ...webRender.leading, attrs } };
  assert.throws(() => buildRendererModel("badge", contract, input), /leading\.attrs: Expected only data attributes/);
});

test("rejects an opted-in definition without a recipe binding", () => {
  assert.throws(() => buildRendererModel("card", contract, webRender), /card: webRender needs a build-time recipe binding/);
});

test("rejects a renderer without a web contract", () => {
  assert.throws(() => buildRendererModel("badge", { ...contract, platforms: {} }, webRender), /badge: webRender needs a web contract/);
});

test("rejects enum values that differ between the recipe and the effective web contract", () => {
  assert.throws(() => buildRendererModel("badge", {
    ...contract,
    platforms: { web: { props: { size: { ...contract.props.size, values: ["default", "header", "inline", "lg"] } } } },
  }, webRender), /recipe values for "size" must match the web contract.*"lg".*"sm"/);
});

test("rejects a recipe default that differs from a declared contract default", () => {
  assert.throws(() => buildRendererModel("badge", {
    ...contract,
    props: { ...contract.props, dot: { ...contract.props.dot, default: true } },
  }, webRender), /recipe default for "dot" must match/);
});

test("rejects unsupported contract types", () => {
  assert.throws(() => buildRendererModel("badge", {
    ...contract,
    props: { ...contract.props, label: { type: "node", description: "Label" } },
  }, webRender), /web prop "label" has unsupported contract type "node"/);
});

test("rejects contract props absent from the recipe", () => {
  assert.throws(() => buildRendererModel("badge", {
    ...contract,
    props: { ...contract.props, hidden: { type: "boolean", description: "Hidden" } },
  }, webRender), /web prop "hidden" is missing from the recipe variants/);
});

test("rejects recipe variants absent from the contract", () => {
  const { border: _border, ...props } = contract.props;
  assert.throws(() => buildRendererModel("badge", { ...contract, props }, webRender), /recipe variant "border" is missing from the web contract/);
});

test("rejects duplicate component ids before loading either definition", async (context) => {
  const directory = scratch(context);
  for (const level of ["atoms", "molecules"]) {
    const component = join(directory, level, "badge");
    mkdirSync(component, { recursive: true });
    writeFileSync(join(component, "badge.definition.ts"), 'throw new Error("definition was loaded");');
  }
  await assert.rejects(loadDefinitions(directory), /Duplicate component definition id "badge".*atoms.*molecules/);
});

test("loads a definition without renderer metadata", async (context) => {
  const directory = scratch(context);
  const { webRender: _webRender, ...legacy } = definition;
  writeFileSync(join(directory, "badge.definition.ts"), `export const definition = ${JSON.stringify(legacy)};`);
  const [entry] = await loadDefinitions(directory);
  assert.deepEqual(entry?.definition, legacy);
  assert.equal(entry?.renderer, undefined);
});

test("rejects functions before serialization can discard them or call toJSON", async (context) => {
  const directory = scratch(context);
  const file = join(directory, "badge.definition.ts");
  writeFileSync(file, `
    export const definition = ${JSON.stringify(definition)};
    definition.webRender.leading.attrs.toJSON = () => { throw new Error("serialized"); };
  `);
  await assert.rejects(loadDefinitions(directory), /badge\.webRender\.leading\.attrs\.toJSON: expected JSON data, got function/);
});
