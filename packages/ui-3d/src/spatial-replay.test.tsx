import { readFileSync } from "node:fs";
import { join } from "node:path";

import { act } from "@react-three/test-renderer";
import * as ui from "@vllnt/ui";
import { IntentScope } from "@vllnt/ui";
import { type SceneSpec, validateSceneSpec } from "@vllnt/ui-core/scene";
import {
  createManualIntentProvider,
  type GestureEvent,
  gestureToIntent,
  type InputIntent,
  type InputIntentName,
  inputIntents,
  intentKeys,
  matchVoiceIntent,
} from "@vllnt/ui-core/spatial";
import type { ComponentType, ReactElement } from "react";
import { afterEach, describe, expect, it } from "vitest";

import type { SceneBridge } from "./bridge";
import { SceneA11yMirror } from "./scene-a11y-mirror";
import { ScenePanel } from "./scene-panel";
import { node } from "./test-support/fixtures";
import { mount, unmountAll } from "./test-support/mount";
import { createXrIntentProvider } from "./xr";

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

const isSceneSpec = (value: unknown): value is SceneSpec =>
  isRecord(value) && Array.isArray(value.nodes) && value.version === 1;

function readFixture(): Fixture {
  const parsed: unknown = JSON.parse(
    readFileSync(
      join(__dirname, "../../design/fixtures/spatial-replay.json"),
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

const isComponent = (value: unknown): value is AnyComponent =>
  typeof value === "function" || (isRecord(value) && "$$typeof" in value);

function componentNamed(name: string): AnyComponent {
  const found = new Map(Object.entries(ui)).get(name);
  if (!isComponent(found)) {
    throw new TypeError(
      `spatial-replay.json names "${name}", which @vllnt/ui does not export as a component.`,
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

/** Where the menu sits in the scene. A host must not change the log. */
const hosts: Readonly<Record<string, (menu: ReactElement) => ReactElement>> = {
  "scene panel": (menu) => menu,
  "scene panel, holo panel": (menu) => (
    <HoloPanel title="Tools">{menu}</HoloPanel>
  ),
};

async function inOrder<T>(
  items: readonly T[],
  each: (item: T) => Promise<void>,
): Promise<void> {
  const [first, ...rest] = items;
  if (first === undefined) return;
  await each(first);
  await inOrder(rest, each);
}

/**
 * Presses a key on the focused element, then does what a browser does for Enter and Space on a
 * button. `Tab` takes focus to the toolbar's one tab stop, for a menu that does not take focus on
 * its own.
 */
function press(key: string): void {
  if (key === "Tab") {
    const stop = document.querySelector<HTMLElement>(
      '[role="toolbar"] [tabindex="0"]',
    );
    if (stop === null) {
      throw new Error(
        "A recording starts with Tab, and no toolbar has a tab stop.",
      );
    }
    stop.focus();
    return;
  }
  const target = document.activeElement ?? document.body;
  const proceed = target.dispatchEvent(
    new KeyboardEvent("keydown", { bubbles: true, cancelable: true, key }),
  );
  if (proceed && (key === "Enter" || key === " ")) {
    target.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  }
}

/** What the real mappers make of one recorded step. A headset step goes to the session, not to a mapper. */
function toIntent(step: Step): InputIntent | undefined {
  if ("voice" in step) return matchVoiceIntent(step.voice);
  if ("gesture" in step) return gestureToIntent(step.gesture);
  if ("agent" in step) return { ...step.agent, source: "agent" };
  return undefined;
}

async function run(
  recording: Recording,
  host: string,
  by: "input" | "key",
): Promise<readonly string[]> {
  const menu = fixture.menus[recording.menu];
  const place = hosts[host];
  if (menu === undefined || place === undefined) {
    throw new Error(`No menu "${recording.menu}" or host "${host}" to run.`);
  }
  const log: string[] = [];
  const manual = createManualIntentProvider();
  const session = new EventTarget();
  const providers = [manual, createXrIntentProvider(session)];
  const Bridge: SceneBridge = ({ children }) => (
    <IntentScope providers={providers}>{children}</IntentScope>
  );
  await mount(
    <ScenePanel bridge={Bridge} node={node("menu")} size={[0.6, 0.4]}>
      {place(menuElement(menu, log))}
    </ScenePanel>,
  );
  await (by === "key"
    ? inOrder(recording.key, async (key) => {
        await act(async () => {
          press(key);
        });
      })
    : inOrder(recording.input, async (step) => {
        await act(async () => {
          if ("xr" in step) {
            session.dispatchEvent(new Event(step.xr));
            return;
          }
          const intent = toIntent(step);
          if (intent !== undefined) manual.send(intent);
        });
      }));
  await unmountAll();
  return log;
}

afterEach(unmountAll);

describe.each(Object.keys(hosts))(
  "a recorded stream runs the same action as the keys, in a %s host",
  (host) => {
    it.each(fixture.recordings)("$name", async (recording) => {
      const byKey = await run(recording, host, "key");
      const byInput = await run(recording, host, "input");
      expect(byInput).toEqual(byKey);
      expect(byKey).toEqual(recording.log);
    });
  },
);

describe("the headset", () => {
  it("replays both events the provider listens to", () => {
    const events = fixture.recordings.flatMap(({ input }) =>
      input.flatMap((step) => ("xr" in step ? [step.xr] : [])),
    );
    expect([...new Set(events)].sort()).toEqual(["select", "squeeze"]);
  });
});

/** The button a node lists in the hidden list, found by the node's id. */
function buttonOf(container: HTMLElement, id: string): HTMLElement {
  const button = container.querySelector<HTMLElement>(
    `[data-scene-node="${id}"]`,
  );
  if (button === null) throw new Error(`No button for the node "${id}".`);
  return button;
}

async function playScript(
  script: Script,
  by: "click" | "key",
): Promise<readonly string[]> {
  const spec = fixture.scenes[script.scene];
  if (spec === undefined) throw new Error(`No scene "${script.scene}".`);
  const log: string[] = [];
  const { container } = await mount(
    <SceneA11yMirror
      onAction={(intent, { id }) => {
        log.push(`${intent}:${id}`);
      }}
      spec={spec}
    />,
  );
  await inOrder(script.steps, async ({ intent, node: id }) => {
    const button = buttonOf(container, id);
    const [firstKey = ""] = intentKeys[intent];
    await act(async () => {
      if (by === "click" && intent === "activate") {
        button.click();
        return;
      }
      button.focus();
      press(firstKey);
    });
  });
  await unmountAll();
  return log;
}

describe("a recorded script on the scene mirror", () => {
  it.each(fixture.scripts)("$name", async (script) => {
    const byKey = await playScript(script, "key");
    const byClick = await playScript(script, "click");
    expect(byClick).toEqual(byKey);
    expect(byKey).toEqual(script.log);
  });
});
