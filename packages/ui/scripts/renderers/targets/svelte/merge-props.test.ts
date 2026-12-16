import assert from "node:assert/strict";
import { test } from "node:test";

import { mergeProps } from "../../../../../ui-svelte/src/merge-props.ts";

test("keeps a semicolon inside a data URL and merges the declarations around it", () => {
  const image = 'url("data:image/png;base64,AAAA")';
  assert.deepEqual(
    mergeProps({ style: `background-image: ${image}; color: red` }, { style: "color: blue" }).style,
    `background-image: ${image}; color: blue`,
  );
});

test("keeps a semicolon inside an unquoted url() and inside a quoted string", () => {
  assert.deepEqual(
    mergeProps({ style: "background: url(data:image/svg+xml;utf8,<svg/>); --label: 'a;b'" }, { style: 'content: "c;d"' }).style,
    "background: url(data:image/svg+xml;utf8,<svg/>); --label: 'a;b'; content: \"c;d\"",
  );
});

test("a child declaration replaces the button's declaration of the same property", () => {
  assert.equal(mergeProps({ style: "color: red; margin: 0" }, { style: "color: blue;" }).style, "color: blue; margin: 0");
});

test("reads an escaped quote as part of the string, not its end", () => {
  assert.equal(mergeProps({ style: 'content: "a\\";b"; color: red' }, { style: "" }).style, 'content: "a\\";b"; color: red');
});
