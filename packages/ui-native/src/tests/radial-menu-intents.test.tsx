import { type ReactElement, type ReactNode, StrictMode, useState } from "react";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { act, fireEvent, screen } from "@testing-library/react-native";
import { lightTheme } from "@vllnt/ui-core";
import {
  createManualIntentProvider,
  type InputIntent,
  type InputIntentName,
  inputIntents,
} from "@vllnt/ui-core/spatial";
import { AccessibilityInfo, Pressable } from "react-native";

import {
  OrbitalMenu,
  OrbitalMenuItem,
} from "../components/atoms/orbital-menu/orbital-menu";
import {
  RadialMenu,
  RadialMenuItem,
} from "../components/atoms/radial-menu/radial-menu";
import { Text as PackageText } from "../components/atoms/text/text";
import { IntentScope, useIntentTarget } from "../primitives/intent-scope";

import {
  advanceTimers,
  flushMicrotasks,
  renderThemed,
  styleOf,
} from "./test-utils";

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
  new Set<unknown>(inputIntents).has(value);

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
      join(__dirname, "../../../design/fixtures/spatial-scenarios.json"),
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

const key = (name: string) => ({ nativeEvent: { key: name } });

type Rendering = {
  readonly element: ReactElement;
  readonly role: "button" | "menuitem";
};

function radialMenu(items: readonly MenuItem[], log: string[]): Rendering {
  return {
    element: (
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
    ),
    role: "menuitem",
  };
}

function orbitalMenu(items: readonly MenuItem[], log: string[]): Rendering {
  return {
    element: (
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
    ),
    role: "button",
  };
}

function rendering(
  component: string,
  items: readonly MenuItem[],
  log: string[],
): Rendering {
  switch (component) {
    case "orbital-menu":
      return orbitalMenu(items, log);
    case "radial-menu":
      return radialMenu(items, log);
    default:
      throw new Error(
        `spatial-scenarios.json has a row for "${component}", which the native suite does not render. Add it to radial-menu-intents.test.tsx.`,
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
  const { element, role } = rendering(scenario.component, setup.items, log);
  const view = renderThemed(
    <IntentScope providers={providers}>{element}</IntentScope>,
  );
  if (by === "key") {
    scenario.key.forEach((name) => {
      fireEvent(screen.getAllByRole(role)[0], "keyDown", key(name));
    });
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

type Seen = string[];

function dangerMenu(log: Seen) {
  const provider = createManualIntentProvider();
  const providers = [provider];
  const view = renderThemed(
    <IntentScope
      onIntent={(intent, result) => {
        log.push(`${intent.intent}:${result}`);
      }}
      providers={providers}
    >
      <RadialMenu
        defaultOpen
        label="Danger menu"
        onOpenChange={(open) => log.push(`open:${String(open)}`)}
        testID="danger-menu"
      >
        <RadialMenuItem
          label="Copy"
          onSelect={(value) => log.push(`select:${value}`)}
          value="copy"
        />
        <RadialMenuItem
          label="Delete"
          onSelect={(value) => log.push(`select:${value}`)}
          tone="danger"
          value="delete"
        />
      </RadialMenu>
    </IntentScope>,
  );
  const send = (step: Step, source: InputIntent["source"] = "voice") => {
    act(() => {
      provider.send({ source, ...step });
    });
  };
  return { send, view };
}

function iconMenu() {
  const provider = createManualIntentProvider();
  renderThemed(
    <IntentScope providers={[provider]}>
      <RadialMenu defaultOpen label="Icon menu">
        <RadialMenuItem
          icon={<PackageText>copy-glyph</PackageText>}
          label="Copy"
          value="copy"
        />
        <RadialMenuItem
          icon={<PackageText>delete-glyph</PackageText>}
          label="Delete"
          tone="danger"
          value="delete"
        />
      </RadialMenu>
    </IntentScope>,
  );
  const activate = () => {
    act(() => {
      provider.send({ intent: "activate", source: "voice", target: "Delete" });
    });
  };
  return { activate };
}

const glyphColorOf = (name: string) =>
  styleOf(screen.getByText(name, { includeHiddenElements: true })).color;

describe("RadialMenu danger items (A5)", () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it("runs nothing on the first activate and runs the item on the second", () => {
    const log: Seen = [];
    const { send } = dangerMenu(log);
    send({ intent: "activate", target: "Delete" });
    expect(log).not.toContain("select:delete");
    send({ intent: "activate", target: "Delete" });
    expect(log).toContain("select:delete");
    expect(log).toContain("open:false");
  });

  it.each(["agent", "gesture", "voice"] as const)(
    "asks a %s twice as well",
    (source) => {
      const log: Seen = [];
      const { send } = dangerMenu(log);
      send({ intent: "activate", target: "Delete" }, source);
      expect(log).not.toContain("select:delete");
      send({ intent: "activate", target: "Delete" }, source);
      expect(log).toContain("select:delete");
    },
  );

  it("asks again once five seconds have passed", () => {
    const log: Seen = [];
    const { send } = dangerMenu(log);
    send({ intent: "activate", target: "Delete" });
    advanceTimers(5001);
    send({ intent: "activate", target: "Delete" });
    expect(log).not.toContain("select:delete");
    send({ intent: "activate", target: "Delete" });
    expect(log).toContain("select:delete");
  });

  it("still counts the second activate just inside five seconds", () => {
    const log: Seen = [];
    const { send } = dangerMenu(log);
    send({ intent: "activate", target: "Delete" });
    advanceTimers(4999);
    send({ intent: "activate", target: "Delete" });
    expect(log).toContain("select:delete");
  });

  it("starts over when another intent comes between", () => {
    const log: Seen = [];
    const { send } = dangerMenu(log);
    send({ intent: "activate", target: "Delete" });
    send({ intent: "previous" });
    send({ intent: "activate", target: "Delete" });
    expect(log).not.toContain("select:delete");
  });

  it("runs the focused danger item on a second activate with no label", () => {
    const log: Seen = [];
    const { send } = dangerMenu(log);
    send({ intent: "next" });
    send({ intent: "activate" });
    expect(log).not.toContain("select:delete");
    send({ intent: "activate" });
    expect(log).toContain("select:delete");
  });

  it("fills the waiting item and says so to a screen reader", async () => {
    const speak = jest.spyOn(AccessibilityInfo, "announceForAccessibility");
    const log: Seen = [];
    const { send } = dangerMenu(log);
    send({ intent: "activate", target: "Delete" });
    await flushMicrotasks();
    expect(speak).toHaveBeenCalledWith("Delete. Activate again to confirm.");
    expect(
      styleOf(screen.getByRole("menuitem", { name: "Delete" })).backgroundColor,
    ).not.toBe(
      styleOf(screen.getByRole("menuitem", { name: "Copy" })).backgroundColor,
    );
  });

  it("tints a danger icon red, then to the destructive foreground while it waits", () => {
    const { activate } = iconMenu();
    expect(glyphColorOf("delete-glyph")).toBe(lightTheme.colors.destructive);
    expect(glyphColorOf("copy-glyph")).toBe(lightTheme.colors.foreground);
    activate();
    expect(glyphColorOf("delete-glyph")).toBe(
      lightTheme.colors.destructiveForeground,
    );
    expect(glyphColorOf("copy-glyph")).toBe(lightTheme.colors.foreground);
    advanceTimers(5001);
    expect(glyphColorOf("delete-glyph")).toBe(lightTheme.colors.destructive);
  });

  it("runs a danger item at once on a press or a key", () => {
    const log: Seen = [];
    dangerMenu(log);
    fireEvent.press(screen.getByRole("menuitem", { name: "Delete" }));
    expect(log).toContain("select:delete");
  });

  it("runs a danger item at once on a key, even while an intent waits", () => {
    const log: Seen = [];
    const { send } = dangerMenu(log);
    send({ intent: "activate", target: "Delete" });
    expect(log).not.toContain("select:delete");
    fireEvent(
      screen.getByRole("menuitem", { name: "Copy" }),
      "keyDown",
      key("Enter"),
    );
    expect(log).toContain("select:delete");
  });
});

describe("IntentScope with RadialMenu", () => {
  it("says handled for an intent a menu runs and ignored for one nobody runs", () => {
    const log: Seen = [];
    const { send } = dangerMenu(log);
    send({ intent: "next" });
    send({ intent: "activate", target: "Nothing here" });
    expect(log).toEqual(["next:handled", "activate:ignored"]);
  });

  it("ignores every intent while the menu is closed", () => {
    const log: Seen = [];
    const { send, view } = dangerMenu(log);
    send({ intent: "dismiss" });
    expect(screen.queryByTestId("danger-menu")).toBeNull();
    send({ intent: "next" });
    expect(log).toEqual(["open:false", "dismiss:handled", "next:ignored"]);
    view.unmount();
  });

  it("routes an intent to the menu that has the label", () => {
    const log: Seen = [];
    const provider = createManualIntentProvider();
    const providers = [provider];
    renderThemed(
      <IntentScope providers={providers}>
        <RadialMenu defaultOpen label="First menu">
          <RadialMenuItem
            label="Copy"
            onSelect={(value) => log.push(`first:${value}`)}
            value="copy"
          />
        </RadialMenu>
        <RadialMenu defaultOpen label="Second menu">
          <RadialMenuItem
            label="Share"
            onSelect={(value) => log.push(`second:${value}`)}
            value="share"
          />
        </RadialMenu>
      </IntentScope>,
    );
    act(() => {
      provider.send({ intent: "activate", source: "agent", target: "Copy" });
    });
    expect(log).toEqual(["first:copy"]);
  });

  it("stops listening when the scope unmounts", () => {
    const seen: string[] = [];
    const provider = createManualIntentProvider();
    const providers = [provider];
    const view = renderThemed(
      <IntentScope
        onIntent={(intent) => seen.push(intent.intent)}
        providers={providers}
      >
        <RadialMenu defaultOpen label="Quick actions">
          <RadialMenuItem label="Copy" value="copy" />
        </RadialMenu>
      </IntentScope>,
    );
    act(() => {
      provider.send({ intent: "next", source: "gesture" });
    });
    view.unmount();
    provider.send({ intent: "next", source: "gesture" });
    expect(seen).toEqual(["next"]);
  });

  it("lets a component use useIntentTarget outside any scope", () => {
    const handled = jest.fn();
    function Probe() {
      useIntentTarget({ next: handled });
      return null;
    }
    expect(() => renderThemed(<Probe />)).not.toThrow();
    expect(handled).not.toHaveBeenCalled();
  });

  it("says ignored for next, previous and activate when no item can run", () => {
    const log: Seen = [];
    const provider = createManualIntentProvider();
    const providers = [provider];
    renderThemed(
      <IntentScope
        onIntent={(intent, result) => {
          log.push(`${intent.intent}:${result}`);
        }}
        providers={providers}
      >
        <RadialMenu defaultOpen label="Nothing to run" testID="blocked">
          <RadialMenuItem disabled label="Archive" value="archive" />
        </RadialMenu>
      </IntentScope>,
    );
    act(() => {
      (["next", "previous", "activate"] as const).forEach((intent) => {
        provider.send({ intent, source: "voice" });
      });
    });
    expect(log).toEqual([
      "next:ignored",
      "previous:ignored",
      "activate:ignored",
    ]);
    act(() => {
      provider.send({ intent: "dismiss", source: "voice" });
    });
    expect(log.at(-1)).toBe("dismiss:handled");
    expect(screen.queryByTestId("blocked")).toBeNull();
  });

  it("lets the innermost target answer dismiss, even when both mount together", () => {
    const calls: string[] = [];
    const provider = createManualIntentProvider();
    const providers = [provider];
    function Layer({
      children,
      name,
    }: {
      readonly children?: ReactNode;
      readonly name: string;
    }) {
      useIntentTarget({
        dismiss: () => {
          calls.push(name);
        },
      });
      return children;
    }
    renderThemed(
      <IntentScope providers={providers}>
        <Layer name="outer">
          <Layer name="inner" />
        </Layer>
      </IntentScope>,
    );
    act(() => {
      provider.send({ intent: "dismiss", source: "agent" });
    });
    expect(calls).toEqual(["inner"]);
  });

  it("keeps that order when React renders every component twice", () => {
    const calls: string[] = [];
    const provider = createManualIntentProvider();
    const providers = [provider];
    function Layer({
      children,
      name,
    }: {
      readonly children?: ReactNode;
      readonly name: string;
    }) {
      useIntentTarget({
        dismiss: () => {
          calls.push(name);
        },
      });
      return children;
    }
    renderThemed(
      <StrictMode>
        <IntentScope providers={providers}>
          <Layer name="outer">
            <Layer name="inner" />
          </Layer>
        </IntentScope>
      </StrictMode>,
    );
    act(() => {
      provider.send({ intent: "dismiss", source: "agent" });
    });
    expect(calls).toEqual(["inner"]);
  });

  it("makes a target that turns active again the newest, even above a target inside it", () => {
    const calls: string[] = [];
    const provider = createManualIntentProvider();
    const providers = [provider];
    function Layer({
      children,
      name,
    }: {
      readonly children?: ReactNode;
      readonly name: string;
    }) {
      const [active, setActive] = useState(true);
      useIntentTarget(
        {
          dismiss: () => {
            calls.push(name);
          },
        },
        { active },
      );
      return (
        <>
          <Pressable
            accessibilityLabel={`toggle ${name}`}
            onPress={() => {
              setActive((current) => !current);
            }}
          />
          {children}
        </>
      );
    }
    renderThemed(
      <IntentScope providers={providers}>
        <Layer name="outer">
          <Layer name="inner" />
        </Layer>
      </IntentScope>,
    );
    fireEvent.press(screen.getByLabelText("toggle outer"));
    fireEvent.press(screen.getByLabelText("toggle outer"));
    act(() => {
      provider.send({ intent: "dismiss", source: "agent" });
    });
    expect(calls).toEqual(["outer"]);
  });

  it("lets the newest active target answer first", () => {
    const calls: string[] = [];
    const provider = createManualIntentProvider();
    const providers = [provider];
    function Target({ name }: { readonly name: string }) {
      useIntentTarget({
        next: () => {
          calls.push(name);
        },
      });
      return null;
    }
    renderThemed(
      <IntentScope providers={providers}>
        <Target name="older" />
        <Target name="newer" />
      </IntentScope>,
    );
    act(() => {
      provider.send({ intent: "next", source: "agent" });
    });
    expect(calls).toEqual(["newer"]);
  });
});
