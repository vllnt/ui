import { describe, expect, it, vi } from "vitest";

import { arrangeCommandList, createCommandRanker } from "./command-rank";

const SCORES: Record<string, number> = { a: 1, b: 3, c: 2, d: 0, e: 5, f: 4 };

function build() {
  const list = document.createElement("div");
  list.innerHTML = `
    <div cmdk-item="" id="a"></div>
    <div cmdk-item="" id="b"></div>
    <div cmdk-group="">
      <div cmdk-group-heading="">Heading</div>
      <div cmdk-item="" id="c"></div>
      <div cmdk-item="" id="d"></div>
      <div cmdk-item="" id="e"></div>
    </div>
    <div cmdk-group="">
      <div><div cmdk-item="" id="f"></div></div>
    </div>`;
  document.body.append(list);
  return list;
}

const ids = (parent: Element) =>
  [...parent.querySelectorAll("[cmdk-item]")].map((item) => item.id);

const score = (item: HTMLElement) => SCORES[item.id] ?? 0;

const written = (item: HTMLElement) => item.id.codePointAt(0) ?? 0;

const MIXED = `
  <div cmdk-group=""><div cmdk-item="" id="c"></div></div>
  <div cmdk-item="" id="a"></div>
  <div cmdk-group=""><div cmdk-item="" id="f"></div></div>`;

describe("arrangeCommandList", () => {
  it("keeps the groups where they are and puts the items outside a group after them, as cmdk does", () => {
    const list = document.createElement("div");
    list.innerHTML = MIXED;
    arrangeCommandList(list, score, written);

    expect(ids(list)).toEqual(["c", "f", "a"]);
  });

  it("puts the items and the groups back in written order when nothing scores", () => {
    const list = document.createElement("div");
    list.innerHTML = MIXED;
    arrangeCommandList(list, score, written);
    arrangeCommandList(list, () => 0, written);

    expect(ids(list)).toEqual(["a", "c", "f"]);
  });

  it("ranks the items of each parent and leaves the groups in written order", () => {
    const list = build();
    arrangeCommandList(list, score, written);

    expect(ids(list)).toEqual(["e", "c", "d", "f", "b", "a"]);
    expect(
      [...list.querySelectorAll("[cmdk-group]")].map((group) => ids(group)),
    ).toEqual([["e", "c", "d"], ["f"]]);
    expect(list.querySelector("[cmdk-group] > :first-child")?.textContent).toBe(
      "Heading",
    );
    list.remove();
  });

  it("leaves a disabled item in front of the ranked items, in a group too", () => {
    const list = document.createElement("div");
    list.innerHTML = `
      <div cmdk-item="" id="a"></div>
      <div cmdk-item="" id="b" aria-disabled="true"></div>
      <div cmdk-item="" id="c"></div>
      <div cmdk-group="">
        <div cmdk-item="" id="d"></div>
        <div cmdk-item="" id="e" aria-disabled="true"></div>
        <div cmdk-item="" id="f"></div>
      </div>`;
    arrangeCommandList(
      list,
      (item) => ({ a: 1, b: 0.5, c: 3, d: 1, e: 0.5, f: 3 })[item.id] ?? 0,
      written,
    );

    expect(ids(list)).toEqual(["b", "e", "f", "d", "c", "a"]);
  });

  it("moves the wrapper of an item with the item", () => {
    const list = document.createElement("div");
    list.innerHTML = `
      <div><div cmdk-item="" id="a"></div></div>
      <div><div cmdk-item="" id="b"></div></div>`;
    arrangeCommandList(list, score, written);

    expect(ids(list)).toEqual(["b", "a"]);
  });

  it("writes nothing when the items are already in order", () => {
    const list = build();
    arrangeCommandList(list, score, written);
    const observer = new MutationObserver(vi.fn());
    observer.observe(list, { childList: true, subtree: true });
    arrangeCommandList(list, score, written);

    expect(observer.takeRecords()).toHaveLength(0);
    observer.disconnect();
    list.remove();
  });

  it("restores the written order when every score is 0", () => {
    const list = build();
    arrangeCommandList(list, score, written);
    arrangeCommandList(list, () => 0, written);

    expect(ids(list)).toEqual(["a", "b", "c", "d", "e", "f"]);
    list.remove();
  });

  it("breaks ties by the written order, not by the order of the last pass", () => {
    const list = build();
    arrangeCommandList(list, (item) => (item.id === "b" ? 2 : 1), written);
    expect(ids(list).slice(-2)).toEqual(["b", "a"]);
    arrangeCommandList(list, () => 1, written);

    expect(ids(list).slice(-2)).toEqual(["a", "b"]);
    list.remove();
  });

  it("puts an item that left the page and came back in its written place", () => {
    const list = build();
    list.querySelector("#a")?.remove();
    arrangeCommandList(list, () => 0, written);
    expect(ids(list)).toEqual(["b", "c", "d", "e", "f"]);

    const back = document.createElement("div");
    back.setAttribute("cmdk-item", "");
    back.id = "a";
    list.append(back);
    arrangeCommandList(list, () => 0, written);

    expect(ids(list)).toEqual(["a", "b", "c", "d", "e", "f"]);
    list.remove();
  });
});

describe("createCommandRanker", () => {
  it("keeps the groups where they are, with the items outside a group after them", () => {
    const list = document.createElement("div");
    list.innerHTML = MIXED;
    createCommandRanker().arrange(list, score);

    expect(ids(list)).toEqual(["c", "f", "a"]);
  });

  it("ranks the items of each parent and leaves the groups in written order", () => {
    const list = build();
    createCommandRanker().arrange(list, score);

    expect(ids(list)).toEqual(["e", "c", "d", "f", "b", "a"]);
    list.remove();
  });

  it("writes nothing when the items are already in order", () => {
    const list = build();
    const ranker = createCommandRanker();
    ranker.arrange(list, score);
    const observer = new MutationObserver(vi.fn());
    observer.observe(list, { childList: true, subtree: true });
    ranker.arrange(list, score);

    expect(observer.takeRecords()).toHaveLength(0);
    observer.disconnect();
    list.remove();
  });

  it("restores the first order when every score is 0", () => {
    const list = build();
    const ranker = createCommandRanker();
    ranker.arrange(list, score);
    ranker.arrange(list, () => 0);

    expect(ids(list)).toEqual(["a", "b", "c", "d", "e", "f"]);
    list.remove();
  });

  it("breaks ties by the first order, not by the order of the last pass", () => {
    const list = build();
    const ranker = createCommandRanker();
    ranker.arrange(list, (item) => (item.id === "b" ? 2 : 1));
    expect(ids(list).slice(-2)).toEqual(["b", "a"]);
    ranker.arrange(list, () => 1);

    expect(ids(list).slice(-2)).toEqual(["a", "b"]);
    list.remove();
  });
});
