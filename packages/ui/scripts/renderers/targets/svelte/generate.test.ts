import assert from "node:assert/strict";
import { test } from "node:test";

import { canonical, referenceMarkup, units } from "../fixtures.ts";
import { files, generation } from "./generate.ts";
import { loadServer } from "./harness.ts";

const loaded = loadServer("server");

test("emits one component and one declaration per renderer model, with the index and the merge helper", async () => {
  assert.deepEqual(
    [...(await files()).keys()].sort(),
    [
      "Badge.svelte", "Button.svelte", "Heading.svelte", "badge.d.ts", "button.d.ts", "heading.d.ts",
      "index.d.ts", "index.js", "merge-props.ts",
    ],
  );
});

test("the committed sources are what the generator emits", async () => {
  await generation(true);
});

test("compiles without a warning, and renders without a DOM", async () => {
  const bundle = await loaded;
  assert.deepEqual(bundle.warnings, []);
  assert.equal(typeof document, "undefined");
  assert.equal(typeof window, "undefined");
});

test("renders every Badge, Heading and Button case on the server like the React reference", async () => {
  const bundle = await loaded;
  const all = units();
  assert.ok(all.length > 250, "Expected the Badge, Heading and Button cases");
  const different: { id: string; svelte: string[]; react: string[] }[] = [];
  for (const unit of all) {
    const svelte = canonical(bundle.render(bundle.Host, { props: { spec: unit.spec } }).body, { comments: false });
    const react = canonical(referenceMarkup(unit));
    if (JSON.stringify(svelte) !== JSON.stringify(react)) different.push({ id: unit.id, svelte, react });
  }
  assert.deepEqual(different.slice(0, 3), []);
});
