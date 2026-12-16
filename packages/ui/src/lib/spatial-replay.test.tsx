import { readFileSync } from "node:fs";
import { join } from "node:path";

import { act, fireEvent, render } from "@testing-library/react";
import {
  createManualIntentProvider,
  defaultGestureMap,
  defaultVoiceVocabulary,
  type GestureEvent,
  gestureToIntent,
  type InputIntent,
  type InputIntentName,
  inputIntents,
  intentKeys,
  matchVoiceIntent,
  normalizeIntentTarget,
} from "@vllnt/ui-core/spatial";
import type { ComponentType, ReactElement } from "react";
import { describe, expect, it } from "vitest";

import * as components from "../components";
import { HoloPanel } from "../components/molecules/holo-panel/holo-panel";

import { IntentScope } from "./intent-scope";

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

type Fixture = {
  readonly menus: Readonly<Record<string, Menu>>;
  readonly recordings: readonly Recording[];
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
    !Array.isArray(parsed.recordings) ||
    !parsed.recordings.every(isRecording)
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
  return { menus, recordings: parsed.recordings };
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
  const proceed = fireEvent.keyDown(target, { key });
  if (proceed && (key === "Enter" || key === " ")) {
    fireEvent.click(target);
  }
}

/** What the real mappers make of one recorded step. A headset step has no mapper here. */
function toIntent(step: Step): InputIntent | undefined {
  if ("voice" in step) return matchVoiceIntent(step.voice);
  if ("gesture" in step) return gestureToIntent(step.gesture);
  if ("agent" in step) return { ...step.agent, source: "agent" };
  return undefined;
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
  const view = render(
    <IntentScope providers={providers}>
      {place(menuElement(menu, log))}
    </IntentScope>,
  );
  if (by === "key") {
    recording.key.forEach(press);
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

describe("the recordings cover what the library maps", () => {
  const steps = fixture.recordings.flatMap(({ input }) => input);

  it("uses only keys the intent table lists, and Tab only first", () => {
    const listed = new Set<string>(Object.values(intentKeys).flat());
    const used = fixture.recordings.flatMap(({ key }) =>
      key.filter((name, index) => name !== "Tab" || index > 0),
    );
    expect(used.filter((key) => !listed.has(key))).toEqual([]);
  });

  it("replays every gesture the default map knows", () => {
    const known = Object.keys(defaultGestureMap).flatMap((kind) =>
      kind === "swipe"
        ? Object.keys(defaultGestureMap.swipe).map(
            (direction) => `swipe:${direction}`,
          )
        : [kind],
    );
    const replayed = steps.flatMap((step) => {
      if (!("gesture" in step) || step.gesture.phase !== "end") return [];
      const { direction, kind } = step.gesture;
      return [kind === "swipe" ? `swipe:${String(direction)}` : kind];
    });
    expect([...new Set(replayed)].sort()).toEqual(known.sort());
  });

  it("says every phrase the default vocabulary knows", () => {
    const spoken = steps.flatMap((step) =>
      "voice" in step ? [normalizeIntentTarget(step.voice)] : [],
    );
    const missing = Object.values(defaultVoiceVocabulary)
      .flat()
      .filter(
        (phrase) =>
          !spoken.some(
            (text) => text === phrase || text.startsWith(`${phrase} `),
          ),
      );
    expect(missing).toEqual([]);
  });

  it("leaves the headset rows to the @vllnt/ui-3d runner, which plays them", () => {
    expect(fixture.recordings.some(hasHeadsetStep)).toBe(true);
    expect(played.length).toBeLessThan(fixture.recordings.length);
  });

  it("has rows for every menu it declares", () => {
    const used = new Set(fixture.recordings.map(({ menu }) => menu));
    expect(Object.keys(fixture.menus).filter((id) => !used.has(id))).toEqual(
      [],
    );
  });
});
