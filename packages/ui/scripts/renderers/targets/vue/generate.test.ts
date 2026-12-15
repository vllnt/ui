import assert from "node:assert/strict";
import { test } from "node:test";

import { models } from "../emit.ts";
import { canonical, referenceMarkup, units } from "../fixtures.ts";
import { vueNode } from "./fixtures.ts";
import { files, generation } from "./generate.ts";
import { loadVue } from "./harness.ts";

const loaded = loadVue("server");

function propNames(component: unknown) {
  assert.ok(typeof component === "object" && component !== null && "props" in component, "Expected a component with props");
  assert.ok(typeof component.props === "object" && component.props !== null, "Expected a props declaration");
  return Object.keys(component.props).sort();
}

test("emits one component per renderer model, with the runtime beside them", async () => {
  assert.deepEqual(
    [...(await files()).keys()].sort(),
    ["badge.ts", "button.ts", "heading.ts", "index.ts", "recipe-runtime.d.ts", "slot.ts"],
  );
});

test("the committed sources are what the generator emits", async () => {
  await generation(true);
});

test("loads and renders without a DOM", async () => {
  await loaded;
  assert.equal(typeof document, "undefined");
  assert.equal(typeof window, "undefined");
});

test("declares the props of each contract and no others", async () => {
  const bundle = await loaded;
  const components = new Map([["badge", bundle.Badge], ["button", bundle.Button], ["heading", bundle.Heading]]);
  for (const { id, props } of models) {
    const expected = Object.entries(props).filter(([, { type }]) => type !== "node").map(([name]) => name).sort();
    assert.deepEqual(propNames(components.get(id)), expected, id);
  }
});

test("renders every Badge, Heading and Button case like the React reference", async () => {
  const bundle = await loaded;
  const all = units();
  assert.ok(all.length > 250, "Expected the Badge, Heading and Button cases");
  const different: { id: string; vue: string[]; react: string[] }[] = [];
  for (const unit of all) {
    const vue = canonical(await bundle.renderToString(bundle.createSSRApp({ render: () => vueNode(unit, bundle) })));
    const react = canonical(referenceMarkup(unit));
    if (JSON.stringify(vue) !== JSON.stringify(react)) different.push({ id: unit.id, vue, react });
  }
  assert.deepEqual(different.slice(0, 3), []);
});
