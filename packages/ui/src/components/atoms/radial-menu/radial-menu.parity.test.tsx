import { readFileSync } from "node:fs";
import { join } from "node:path";

import { act, fireEvent, render } from "@testing-library/react";
import {
  createManualIntentProvider,
  type InputIntentName,
  inputIntents,
} from "@vllnt/ui-core/spatial";
import { describe, expect, it } from "vitest";

import { IntentScope } from "../../../lib/intent-scope";

import { RadialMenu, RadialMenuItem } from "./radial-menu";

type Step = { readonly intent: InputIntentName; readonly target?: string };

type MenuItem = {
  readonly disabled?: boolean;
  readonly label: string;
  readonly value: string;
};

type Scenario = {
  readonly component: string;
  readonly intent: readonly Step[];
  readonly key: readonly string[];
  readonly log: readonly string[];
  readonly name: string;
};

type Fixture = {
  readonly scenarios: readonly Scenario[];
  readonly setups: Readonly<
    Record<string, { readonly items: readonly MenuItem[] }>
  >;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

const isTexts = (value: unknown): value is readonly string[] =>
  Array.isArray(value) && value.every((text) => typeof text === "string");

const isIntentName = (value: unknown): value is InputIntentName =>
  inputIntents.includes(value);

const isStep = (value: unknown): value is Step =>
  isRecord(value) &&
  isIntentName(value.intent) &&
  (value.target === undefined || typeof value.target === "string");

const isScenario = (value: unknown): value is Scenario =>
  isRecord(value) &&
  typeof value.name === "string" &&
  typeof value.component === "string" &&
  isTexts(value.key) &&
  isTexts(value.log) &&
  Array.isArray(value.intent) &&
  value.intent.every(isStep);

const isMenuItem = (value: unknown): value is MenuItem =>
  isRecord(value) &&
  typeof value.label === "string" &&
  typeof value.value === "string";

function readFixture(): Fixture {
  const parsed: unknown = JSON.parse(
    readFileSync(
      join(__dirname, "../../../../../design/fixtures/spatial-scenarios.json"),
      "utf8",
    ),
  );
  if (
    !isRecord(parsed) ||
    !Array.isArray(parsed.scenarios) ||
    !parsed.scenarios.every(isScenario) ||
    !isRecord(parsed.setups)
  ) {
    throw new TypeError("spatial-scenarios.json does not have the A4 shape.");
  }
  const setups = Object.fromEntries(
    Object.entries(parsed.setups).map(([id, setup]) => {
      if (
        !isRecord(setup) ||
        !Array.isArray(setup.items) ||
        !setup.items.every(isMenuItem)
      ) {
        throw new TypeError(
          `spatial-scenarios.json setup "${id}" has no items.`,
        );
      }
      return [id, { items: setup.items }];
    }),
  );
  return { scenarios: parsed.scenarios, setups };
}

const fixture = readFixture();

/** Presses a key on the focused element, then does what a browser does for Enter and Space on a button. */
function press(key: string): void {
  const target = document.activeElement ?? document.body;
  const proceed = fireEvent.keyDown(target, { key });
  if (proceed && (key === "Enter" || key === " ")) {
    fireEvent.click(target);
  }
}

function run(scenario: Scenario, by: "intent" | "key"): readonly string[] {
  const setup = fixture.setups[scenario.component];
  if (scenario.component !== "radial-menu" || setup === undefined) {
    throw new Error(
      `spatial-scenarios.json has a row for "${scenario.component}", which the web suite does not render. Add it to radial-menu.parity.test.tsx.`,
    );
  }
  const log: string[] = [];
  const provider = createManualIntentProvider();
  const providers = [provider];
  const view = render(
    <IntentScope providers={providers}>
      <RadialMenu
        defaultOpen
        label="Quick actions"
        onOpenChange={(open) => log.push(`open:${String(open)}`)}
      >
        {setup.items.map((item) => (
          <RadialMenuItem
            key={item.value}
            {...item}
            onSelect={(value) => log.push(`select:${value}`)}
          />
        ))}
      </RadialMenu>
    </IntentScope>,
  );
  if (by === "key") {
    scenario.key.forEach(press);
  } else {
    scenario.intent.forEach((step) => {
      act(() => {
        provider.send({ source: "voice", ...step });
      });
    });
  }
  view.unmount();
  return log;
}

describe("RadialMenu: a key and an intent run the same action (A4)", () => {
  it("has rows to run", () => {
    expect(fixture.scenarios.length).toBeGreaterThan(0);
  });

  it.each(fixture.scenarios)("$name", (scenario) => {
    const byKey = run(scenario, "key");
    const byIntent = run(scenario, "intent");
    expect(byIntent).toEqual(byKey);
    expect(byKey).toEqual(scenario.log);
  });

  it("runs every intent the contract lists", () => {
    const ran = new Set(
      fixture.scenarios
        .filter(({ component }) => component === "radial-menu")
        .flatMap(({ intent }) => intent.map((step) => step.intent)),
    );
    expect([...ran].sort()).toEqual([...inputIntents].sort());
  });
});
