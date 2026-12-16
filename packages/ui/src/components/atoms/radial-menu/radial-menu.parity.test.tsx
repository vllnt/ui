import { readFileSync } from "node:fs";
import { join } from "node:path";

import { act, fireEvent, render, screen } from "@testing-library/react";
import {
  createManualIntentProvider,
  type InputIntentName,
  inputIntents,
} from "@vllnt/ui-core/spatial";
import type { ReactElement } from "react";
import { describe, expect, it } from "vitest";

import { IntentScope } from "../../../lib/intent-scope";
import { OrbitalMenu, OrbitalMenuItem } from "../orbital-menu/orbital-menu";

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

/**
 * Presses a key on the focused element, then does what a browser does for
 * Enter and Space on a button. `Tab` takes focus to the toolbar's one tab stop,
 * for a menu that does not take focus on its own.
 */
function press(key: string): void {
  if (key === "Tab") {
    screen
      .getByRole("toolbar")
      .querySelector<HTMLElement>('[tabindex="0"]')
      ?.focus();
    return;
  }
  const target = document.activeElement ?? document.body;
  const proceed = fireEvent.keyDown(target, { key });
  if (proceed && (key === "Enter" || key === " ")) {
    fireEvent.click(target);
  }
}

function radialMenu(items: readonly MenuItem[], log: string[]): ReactElement {
  return (
    <RadialMenu
      defaultOpen
      label="Quick actions"
      onOpenChange={(open) => log.push(`open:${String(open)}`)}
    >
      {items.map((item) => (
        <RadialMenuItem
          key={item.value}
          {...item}
          onSelect={(value) => log.push(`select:${value}`)}
        />
      ))}
    </RadialMenu>
  );
}

function orbitalMenu(items: readonly MenuItem[], log: string[]): ReactElement {
  return (
    <OrbitalMenu
      hubLabel="Tools"
      label="Canvas tools"
      onDismiss={() => log.push("dismiss")}
    >
      {items.map((item) => (
        <OrbitalMenuItem
          key={item.value}
          {...item}
          onSelect={(value) => log.push(`select:${value}`)}
        />
      ))}
    </OrbitalMenu>
  );
}

function menuFor(
  component: string,
  items: readonly MenuItem[],
  log: string[],
): ReactElement {
  switch (component) {
    case "orbital-menu":
      return orbitalMenu(items, log);

    case "radial-menu":
      return radialMenu(items, log);

    default:
      throw new Error(
        `spatial-scenarios.json has a row for "${component}", which the web suite does not render. Add it to radial-menu.parity.test.tsx.`,
      );
  }
}

function run(scenario: Scenario, by: "intent" | "key"): readonly string[] {
  const setup = fixture.setups[scenario.component];
  if (setup === undefined) {
    throw new Error(
      `spatial-scenarios.json has a row for "${scenario.component}" and no setup for it.`,
    );
  }
  const log: string[] = [];
  const provider = createManualIntentProvider();
  const providers = [provider];
  const view = render(
    <IntentScope providers={providers}>
      {menuFor(scenario.component, setup.items, log)}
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

describe("A4: a key and an intent run the same action", () => {
  it("has rows to run", () => {
    expect(fixture.scenarios.length).toBeGreaterThan(0);
  });

  it.each(fixture.scenarios)("$component: $name", (scenario) => {
    const byKey = run(scenario, "key");
    const byIntent = run(scenario, "intent");
    expect(byIntent).toEqual(byKey);
    expect(byKey).toEqual(scenario.log);
  });

  it.each(Object.keys(fixture.setups))(
    "%s runs every intent the contract lists",
    (component) => {
      const ran = new Set(
        fixture.scenarios
          .filter((scenario) => scenario.component === component)
          .flatMap(({ intent }) => intent.map((step) => step.intent)),
      );
      expect([...ran].sort()).toEqual([...inputIntents].sort());
    },
  );
});
