import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { HOSTILE_LINK_DATA } from "../__tests__/hostile-link-data";
import type { ShellLinkData, ShellLinkSlot } from "../index";

import { linkMark, shellLinkProps } from "./shell-link";

const SLOTS = [
  "bar",
  "cta",
  "footer",
  "menu",
  "switcher",
] satisfies ShellLinkSlot[];

describe("shellLinkProps", () => {
  it.each(SLOTS)("names the %s slot", (slot) => {
    expect(shellLinkProps(slot)).toEqual({ "data-shell-slot": slot });
  });

  it("names a slot for a link that has no data", () => {
    expect(shellLinkProps("bar", {})).toEqual({ "data-shell-slot": "bar" });
    expect(shellLinkProps("bar", { data: {} })).toEqual({
      "data-shell-slot": "bar",
    });
  });

  it("copies the data- keys of the link", () => {
    const data: ShellLinkData = { "data-from": "a", "data-to": "b" };
    expect(shellLinkProps("footer", { data })).toEqual({
      "data-from": "a",
      "data-shell-slot": "footer",
      "data-to": "b",
    });
  });

  it("drops keys without the data- prefix, even from an untyped object", () => {
    expect(shellLinkProps("cta", { data: HOSTILE_LINK_DATA })).toEqual({
      "data-shell-slot": "cta",
      "data-to": "kept",
    });
  });

  it("does not let data replace the slot", () => {
    expect(
      shellLinkProps("menu", { data: { "data-shell-slot": "bar" } }),
    ).toEqual({ "data-shell-slot": "menu" });
  });

  it("keeps a data- key whose value is undefined, which renders no attribute", () => {
    expect(shellLinkProps("bar", { data: { "data-to": undefined } })).toEqual({
      "data-shell-slot": "bar",
      "data-to": undefined,
    });
  });
});

describe("shellLinkProps hrefLang", () => {
  it("passes on the language of the target page", () => {
    expect(shellLinkProps("footer", { hrefLang: "en" })).toEqual({
      "data-shell-slot": "footer",
      hrefLang: "en",
    });
  });

  it("adds no hrefLang key for a link without one", () => {
    expect(Object.keys(shellLinkProps("bar", {}))).toEqual(["data-shell-slot"]);
  });
});

describe("linkMark", () => {
  it("renders nothing without a mark", () => {
    expect(linkMark()).toBeUndefined();
    expect(linkMark("")).toBeUndefined();
  });

  it("renders a space, then the mark as small muted text", () => {
    expect(renderToStaticMarkup(linkMark("EN"))).toBe(
      ' <span class="text-xs text-muted-foreground">EN</span>',
    );
  });
});
