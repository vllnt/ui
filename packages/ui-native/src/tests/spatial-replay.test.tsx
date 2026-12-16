import { readFileSync } from "node:fs";
import { join } from "node:path";

import { act, fireEvent, screen } from "@testing-library/react-native";
import { type SceneSpec, validateSceneSpec } from "@vllnt/ui-core/scene";
import {
  createManualIntentProvider,
  type GestureEvent,
  gestureToIntent,
  type InputIntent,
  type InputIntentName,
  inputIntents,
  matchVoiceIntent,
} from "@vllnt/ui-core/spatial";
import type { ComponentType, ReactElement } from "react";

import * as components from "../index";

import { renderThemed } from "./test-utils";

type Agent = { readonly intent: InputIntentName; readonly target?: string };

type Step =
  | { readonly agent: Agent }
  | { readonly gesture: GestureEvent }
  | { readonly voice: string }
  | { readonly xr: string };

type MenuItem = {
  readonly disabled?: boolean;
  readonly label: string;
  readonly value: string;
};

type Menu = {
  readonly component: string;
  readonly events: Readonly<Record<string, string>>;
  readonly item: string;
  readonly items: readonly MenuItem[];
  readonly props: Readonly<Record<string, unknown>>;
};

type Recording = {
  readonly input: readonly Step[];
  readonly key: readonly string[];
  readonly log: readonly string[];
  readonly menu: string;
  readonly name: string;
};

type Script = {
  readonly log: readonly string[];
  readonly name: string;
  readonly scene: string;
  readonly steps: readonly {
    readonly intent: InputIntentName;
    readonly node: string;
  }[];
};

type Fixture = {
  readonly menus: Readonly<Record<string, Menu>>;
  readonly recordings: readonly Recording[];
  readonly scenes: Readonly<Record<string, SceneSpec>>;
  readonly scripts: readonly Script[];
};

type AnyComponent = ComponentType<Record<string, unknown>>;

const gestureKinds = new Set(["grab", "pinch", "swipe"]);
const gesturePhases = new Set(["cancel", "end", "start", "update"]);
const swipeDirections = new Set(["down", "left", "right", "up"]);

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

const isText = (value: unknown): value is string => typeof value === "string";

const isTexts = (value: unknown): value is readonly string[] =>
  Array.isArray(value) && value.every(isText);

const intentNames = new Set<unknown>(inputIntents);

const isIntentName = (value: unknown): value is InputIntentName =>
  intentNames.has(value);

const isOptionalText = (value: unknown): boolean =>
  value === undefined || isText(value);

const isGesture = (value: unknown): value is GestureEvent =>
  isRecord(value) &&
  isText(value.kind) &&
  gestureKinds.has(value.kind) &&
  isText(value.phase) &&
  gesturePhases.has(value.phase) &&
  (value.direction === undefined ||
    (isText(value.direction) && swipeDirections.has(value.direction))) &&
  isOptionalText(value.target);

const isAgent = (value: unknown): value is Agent =>
  isRecord(value) && isIntentName(value.intent) && isOptionalText(value.target);

const isStep = (value: unknown): value is Step =>
  isRecord(value) &&
  (isText(value.voice) ||
    isGesture(value.gesture) ||
    isAgent(value.agent) ||
    isText(value.xr));

const isMenuItem = (value: unknown): value is MenuItem =>
  isRecord(value) && isText(value.label) && isText(value.value);

const isMenu = (value: unknown): value is Menu =>
  isRecord(value) &&
  isText(value.component) &&
  isText(value.item) &&
  isRecord(value.props) &&
  isRecord(value.events) &&
  Object.values(value.events).every(isText) &&
  Array.isArray(value.items) &&
  value.items.every(isMenuItem);

const isRecording = (value: unknown): value is Recording =>
  isRecord(value) &&
  isText(value.name) &&
  isText(value.menu) &&
  isTexts(value.key) &&
  isTexts(value.log) &&
  Array.isArray(value.input) &&
  value.input.every(isStep);

const isScriptStep = (value: unknown): boolean =>
  isRecord(value) && isIntentName(value.intent) && isText(value.node);

const isScript = (value: unknown): value is Script =>
  isRecord(value) &&
  isText(value.name) &&
  isText(value.scene) &&
  isTexts(value.log) &&
  Array.isArray(value.steps) &&
  value.steps.every(isScriptStep);

const isSceneSpec = (value: unknown): value is SceneSpec =>
  isRecord(value) && Array.isArray(value.nodes) && value.version === 1;

function sceneNamed(id: string, value: unknown): SceneSpec {
  const spec = { nodes: isRecord(value) ? value.nodes : undefined, version: 1 };
  const problems = validateSceneSpec(spec);
  if (problems.length > 0 || !isSceneSpec(spec)) {
    throw new TypeError(
      `spatial-replay.json scene "${id}" is not a scene: ${problems.join("; ")}`,
    );
  }
  return spec;
}

function readFixture(): Fixture {
  const parsed: unknown = JSON.parse(
    readFileSync(
      join(__dirname, "../../../design/fixtures/spatial-replay.json"),
      "utf8",
    ),
  );
  if (
    !isRecord(parsed) ||
    !isRecord(parsed.menus) ||
    !isRecord(parsed.scenes) ||
    !Array.isArray(parsed.recordings) ||
    !parsed.recordings.every(isRecording) ||
    !Array.isArray(parsed.scripts) ||
    !parsed.scripts.every(isScript)
  ) {
    throw new TypeError("spatial-replay.json does not have the replay shape.");
  }
  const menus = Object.fromEntries(
    Object.entries(parsed.menus).map(([id, menu]) => {
      if (!isMenu(menu)) {
        throw new TypeError(`spatial-replay.json menu "${id}" is not a menu.`);
      }
      return [id, menu];
    }),
  );
  const scenes = Object.fromEntries(
    Object.entries(parsed.scenes).map(([id, scene]) => [
      id,
      sceneNamed(id, scene),
    ]),
  );
  return {
    menus,
    recordings: parsed.recordings,
    scenes,
    scripts: parsed.scripts,
  };
}

const fixture = readFixture();
const hasHeadsetStep = ({ input }: Recording): boolean =>
  input.some((step) => "xr" in step);
const played = fixture.recordings.filter((row) => !hasHeadsetStep(row));

const isComponent = (value: unknown): value is AnyComponent =>
  typeof value === "function" || (isRecord(value) && "$$typeof" in value);

function componentNamed(name: string): AnyComponent {
  const found = new Map(Object.entries(components)).get(name);
  if (!isComponent(found)) {
    throw new TypeError(
      `spatial-replay.json names "${name}", which @vllnt/ui-native does not export as a component.`,
    );
  }
  return found;
}

function menuElement(menu: Menu, log: string[]): ReactElement {
  const Root = componentNamed(menu.component);
  const Item = componentNamed(menu.item);
  const handlers = Object.fromEntries(
    Object.entries(menu.events).map(([property, template]) => [
      property,
      (first: unknown) => {
        log.push(template.replace("{0}", String(first)));
      },
    ]),
  );
  return (
    <Root {...menu.props} {...handlers}>
      {menu.items.map((item) => (
        <Item
          key={item.value}
          {...item}
          onSelect={(value: unknown) => {
            log.push(`select:${String(value)}`);
          }}
        />
      ))}
    </Root>
  );
}

const HoloPanel = componentNamed("HoloPanel");
const IntentScope = componentNamed("IntentScope");
const SceneList = componentNamed("SceneList");

/** Where the menu sits. A host must not change the log. */
const hosts: Readonly<Record<string, (menu: ReactElement) => ReactElement>> = {
  bare: (menu) => menu,
  "holo-panel": (menu) => <HoloPanel title="Tools">{menu}</HoloPanel>,
  "holo-panel, error": (menu) => (
    <HoloPanel error={{ message: "Offline" }} phase="error" title="Tools">
      {menu}
    </HoloPanel>
  ),
  "holo-panel, streaming": (menu) => (
    <HoloPanel phase="streaming" title="Tools">
      {menu}
    </HoloPanel>
  ),
};

/** What the real mappers make of one recorded step. A headset step has no mapper here. */
function toIntent(step: Step): InputIntent | undefined {
  if ("voice" in step) return matchVoiceIntent(step.voice);
  if ("gesture" in step) return gestureToIntent(step.gesture);
  if ("agent" in step) return { ...step.agent, source: "agent" };
  return undefined;
}

/** Presses a key on the menu's first item. A ring menu's items are menu items, an orbital menu's are buttons. */
function pressOnFirstItem(name: string): void {
  const [item] = [
    ...screen.queryAllByRole("menuitem"),
    ...screen.queryAllByRole("button"),
  ];
  if (item === undefined) {
    throw new Error("The menu has no item to press a key on.");
  }
  fireEvent(item, "keyDown", { nativeEvent: { key: name } });
}

function run(
  recording: Recording,
  host: string,
  by: "input" | "key",
): readonly string[] {
  const menu = fixture.menus[recording.menu];
  const place = hosts[host];
  if (menu === undefined || place === undefined) {
    throw new Error(`No menu "${recording.menu}" or host "${host}" to run.`);
  }
  const log: string[] = [];
  const provider = createManualIntentProvider();
  const providers = [provider];
  const view = renderThemed(
    <IntentScope providers={providers}>
      {place(menuElement(menu, log))}
    </IntentScope>,
  );
  if (by === "key") {
    // `Tab` moves focus to the menu's tab stop on the web. A native menu has no focus to move.
    recording.key.filter((name) => name !== "Tab").forEach(pressOnFirstItem);
  } else {
    recording.input.forEach((step) => {
      const intent = toIntent(step);
      if (intent === undefined) return;
      act(() => {
        provider.send(intent);
      });
    });
  }
  view.unmount();
  return log;
}

describe.each(Object.keys(hosts))(
  "a recorded stream runs the same action as the keys, in a %s host",
  (host) => {
    it.each(played)("$name", (recording) => {
      const byKey = run(recording, host, "key");
      const byInput = run(recording, host, "input");
      expect(byInput).toEqual(byKey);
      expect(byKey).toEqual(recording.log);
    });
  },
);

describe("the headset rows", () => {
  it("are left to the @vllnt/ui-3d runner, which plays them", () => {
    expect(fixture.recordings.some(hasHeadsetStep)).toBe(true);
    expect(played.length).toBeLessThan(fixture.recordings.length);
  });
});

/** The word on a button: the intent with a capital letter, as SceneList says it in English. */
function wordFor(intent: InputIntentName): string {
  return `${intent.charAt(0).toUpperCase()}${intent.slice(1)}`;
}

function playScript(script: Script): readonly string[] {
  const spec = fixture.scenes[script.scene];
  if (spec === undefined) throw new Error(`No scene "${script.scene}".`);
  const log: string[] = [];
  const view = renderThemed(
    <SceneList
      onAction={(intent: InputIntentName, { id }: { id: string }) => {
        log.push(`${intent}:${id}`);
      }}
      spec={spec}
    />,
  );
  script.steps.forEach(({ intent, node }) => {
    const label = spec.nodes.find(({ id }) => id === node)?.label;
    if (label === undefined) throw new Error(`No node "${node}".`);
    const button = screen.queryByRole("button", {
      name: `${wordFor(intent)} ${label}`,
    });
    if (button !== null) fireEvent.press(button);
  });
  view.unmount();
  return log;
}

describe("a recorded script on the native scene list", () => {
  it.each(fixture.scripts)("$name", (script) => {
    expect(playScript(script)).toEqual(script.log);
  });
});
