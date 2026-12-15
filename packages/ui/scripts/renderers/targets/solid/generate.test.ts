import assert from "node:assert/strict";
import { test } from "node:test";

import { canonical, referenceMarkup, units } from "../fixtures.ts";
import { solidNode, withoutServerMarks } from "./fixtures.ts";
import { files, generation } from "./generate.ts";
import { loadSolid } from "./harness.ts";

const loaded = loadSolid("server", "server");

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

test("renders every Badge, Heading and plain Button case like the React reference", async () => {
  const bundle = await loaded;
  const all = units().filter(({ spec }) => !spec.child);
  assert.ok(all.length > 250, "Expected the Badge, Heading and Button cases");
  const different: { id: string; solid: string[]; react: string[] }[] = [];
  for (const unit of all) {
    const solid = canonical(bundle.renderToString(() => solidNode(unit, bundle)), { comments: false, normalize: withoutServerMarks });
    const react = canonical(referenceMarkup(unit));
    if (JSON.stringify(solid) !== JSON.stringify(react)) different.push({ id: unit.id, solid, react });
  }
  assert.deepEqual(different.slice(0, 3), []);
});

test("a button as a child renders no element on the server, which is outside what Solid's server renderer supports", async () => {
  const bundle = await loaded;
  const link = units().find(({ spec }) => spec.child);
  assert.ok(link);
  const markup = canonical(bundle.renderToString(() => solidNode(link, bundle)), { comments: false, normalize: withoutServerMarks });
  assert.deepEqual(markup, []);
});
