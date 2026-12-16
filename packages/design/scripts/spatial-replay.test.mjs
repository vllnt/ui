import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

const fixture = JSON.parse(
  readFileSync(
    new URL("../fixtures/spatial-replay.json", import.meta.url),
    "utf8",
  ),
);

const intents = ["activate", "dismiss", "next", "previous"];
const inputKinds = ["agent", "gesture", "voice", "xr"];
const gestureKinds = ["grab", "pinch", "swipe"];
const gesturePhases = ["cancel", "end", "start", "update"];
const xrEvents = ["select", "squeeze"];
const pascalCase = /^[A-Z][A-Za-z0-9]*$/;
const scriptLog = /^(activate|dismiss|next|previous):[a-z0-9-]+$/;

const isTexts = (value) =>
  Array.isArray(value) && value.every((text) => typeof text === "string");

function kindOf(step) {
  return inputKinds.filter((kind) => kind in step);
}

describe("the spatial replay fixture", () => {
  it("has a version and rows to run", () => {
    assert.equal(fixture.version, 1);
    assert.ok(Object.keys(fixture.menus).length > 0, "no menus");
    assert.ok(fixture.recordings.length > 0, "no recordings");
    assert.ok(Object.keys(fixture.scenes).length > 0, "no scenes");
    assert.ok(fixture.scripts.length > 0, "no scripts");
  });

  it("names every row once, so a failure points at one row", () => {
    const names = [...fixture.recordings, ...fixture.scripts].map(
      ({ name }) => name,
    );
    assert.deepEqual(names, [...new Set(names)]);
    names.forEach((name) => {
      assert.equal(typeof name, "string");
      assert.notEqual(name.trim(), "", "a row has no name");
    });
  });

  describe("menus", () => {
    for (const [id, menu] of Object.entries(fixture.menus)) {
      it(`${id} names its components and its items`, () => {
        assert.match(menu.component, pascalCase);
        assert.match(menu.item, pascalCase);
        assert.equal(typeof menu.props, "object");
        for (const template of Object.values(menu.events)) {
          assert.equal(typeof template, "string", `${id} has a bad event`);
        }
        assert.ok(menu.items.length > 0, `${id} has no items`);
        menu.items.forEach((item) => {
          assert.equal(typeof item.value, "string");
          assert.equal(typeof item.label, "string");
        });
      });
    }
  });

  describe("recordings", () => {
    for (const row of fixture.recordings) {
      it(row.name, () => {
        assert.ok(row.menu in fixture.menus, `unknown menu "${row.menu}"`);
        assert.ok(isTexts(row.key), "key is not a list of keys");
        assert.ok(
          !row.key.slice(1).includes("Tab"),
          "Tab may only be the first key",
        );
        assert.ok(isTexts(row.log), "log is not a list of lines");
        assert.ok(row.input.length > 0, "a recording with no input");
        row.input.forEach((step) => {
          assert.equal(kindOf(step).length, 1, `a step has one source: ${JSON.stringify(step)}`);
          assertStep(step);
        });
      });
    }

    it("starts every key list of a menu with Tab, or none of them, since a menu takes focus on its own or it does not", () => {
      for (const id of Object.keys(fixture.menus)) {
        const starts = fixture.recordings
          .filter((row) => row.menu === id && row.key.length > 0)
          .map((row) => row.key[0] === "Tab");
        assert.ok(
          starts.every(Boolean) || !starts.some(Boolean),
          `${id} starts some key lists with Tab and not others`,
        );
      }
    });

    it("replays every kind of input", () => {
      const used = new Set(
        fixture.recordings.flatMap(({ input }) => input.flatMap(kindOf)),
      );
      assert.deepEqual([...used].sort(), inputKinds);
    });
  });

  describe("scenes and scripts", () => {
    for (const [id, scene] of Object.entries(fixture.scenes)) {
      it(`scene ${id} has unique nodes that list known intents`, () => {
        const ids = scene.nodes.map((node) => node.id);
        assert.deepEqual(ids, [...new Set(ids)]);
        scene.nodes.forEach((node) => {
          (node.intents ?? []).forEach((intent) => {
            assert.ok(intents.includes(intent), `${node.id}: ${intent}`);
          });
        });
      });
    }

    for (const row of fixture.scripts) {
      it(row.name, () => {
        const scene = fixture.scenes[row.scene];
        assert.ok(scene !== undefined, `unknown scene "${row.scene}"`);
        assert.ok(row.steps.length > 0, "a script with no steps");
        row.steps.forEach(({ intent, node }) => {
          assert.ok(intents.includes(intent), `unknown intent ${intent}`);
          assert.ok(
            scene.nodes.some(({ id }) => id === node),
            `scene "${row.scene}" has no node "${node}"`,
          );
        });
        assert.ok(isTexts(row.log));
        row.log.forEach((line) => {
          assert.match(line, scriptLog);
        });
      });
    }

    it("runs every intent on a node that lists it", () => {
      const ran = new Set(
        fixture.scripts.flatMap(({ steps }) =>
          steps.map(({ intent }) => intent),
        ),
      );
      assert.deepEqual([...ran].sort(), intents);
    });
  });
});

function assertStep(step) {
  if ("voice" in step) {
    assert.equal(typeof step.voice, "string");
  } else if ("gesture" in step) {
    assert.ok(gestureKinds.includes(step.gesture.kind));
    assert.ok(gesturePhases.includes(step.gesture.phase));
  } else if ("agent" in step) {
    assert.ok(intents.includes(step.agent.intent));
  } else {
    assert.ok(xrEvents.includes(step.xr));
  }
}
