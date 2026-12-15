import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

// Test A4 (docs/foundations/SPATIAL.md 4.2): a component whose contract lists
// `intents` must have rows in the shared parity matrix, one for every intent
// it lists. The web and native suites run the rows. This file checks that the
// matrix and the contracts agree, so a component cannot list an intent that no
// row proves.

const directory = join(dirname(fileURLToPath(import.meta.url)), "..");
const readJson = (path) => JSON.parse(readFileSync(join(directory, path), "utf8"));

const contracts = readJson("component-contracts.json").components;
const matrix = readJson("fixtures/spatial-scenarios.json");
const intentNames = readJson("component-contracts.schema.json").$defs.component.properties.intents.items.enum;

const listing = Object.entries(contracts).filter(([, contract]) => contract.intents !== undefined);
const rowsOf = (id) => matrix.scenarios.filter(({ component }) => component === id);

describe("the A4 parity matrix", () => {
  it("has a version and rows", () => {
    assert.equal(matrix.version, 1);
    assert.ok(matrix.scenarios.length > 0, "spatial-scenarios.json has no scenarios.");
  });

  it("is shaped the way the web and native suites read it", () => {
    for (const row of matrix.scenarios) {
      const where = `scenario "${row.name}"`;
      assert.equal(typeof row.name, "string", `${where} needs a name.`);
      assert.ok(row.component in matrix.setups, `${where}: no setup for "${row.component}".`);
      assert.ok(Array.isArray(row.key) && row.key.every((key) => typeof key === "string"), `${where}: key is a list of key names.`);
      assert.ok(
        Array.isArray(row.intent) &&
          row.intent.every(
            ({ intent, source, target }) =>
              intentNames.includes(intent) &&
              source === undefined &&
              (target === undefined || typeof target === "string"),
          ),
        `${where}: intent is a list of { intent, target? } with an intent from ${intentNames.join(", ")}.`,
      );
      assert.ok(Array.isArray(row.log) && row.log.every((line) => typeof line === "string"), `${where}: log is a list of lines.`);
    }
  });

  it("names only components whose contract lists intents", () => {
    for (const { component, name } of matrix.scenarios) {
      assert.ok(
        contracts[component]?.intents !== undefined,
        `Scenario "${name}" runs "${component}", but its contract lists no intents. List them in component-contracts.json or remove the row.`,
      );
    }
  });

  it("covers every component that lists intents", () => {
    assert.ok(listing.length > 0, "No contract lists intents, so nothing proves them.");
    for (const [id] of listing) {
      assert.ok(
        rowsOf(id).length > 0,
        `"${id}" lists intents but spatial-scenarios.json has no row for it. Add one before you list an intent.`,
      );
    }
  });

  it("runs every intent a component lists", () => {
    for (const [id, contract] of listing) {
      const run = new Set(rowsOf(id).flatMap(({ intent }) => intent.map((step) => step.intent)));
      for (const name of contract.intents) {
        assert.ok(
          run.has(name),
          `"${id}" lists the "${name}" intent, but no row in spatial-scenarios.json runs it. Add a row that does, or stop listing it.`,
        );
      }
    }
  });
});
