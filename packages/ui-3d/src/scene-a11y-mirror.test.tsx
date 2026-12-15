import { act } from "@react-three/test-renderer";
import type { SceneNode, SceneSpec } from "@vllnt/ui-core/scene";
import type { InputIntentName } from "@vllnt/ui-core/spatial";
import { intentKeys } from "@vllnt/ui-core/spatial";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { SceneBridge } from "./bridge";
import { SceneA11yMirror } from "./scene-a11y-mirror";
import { ConnectEvents } from "./test-support/connect-events";
import { at, node } from "./test-support/fixtures";
import { mount, unmountAll } from "./test-support/mount";

type Action = readonly [intent: InputIntentName, id: string];

const all = ["activate", "dismiss", "next", "previous"] as const;
const spec: SceneSpec = {
  nodes: [
    node("save", "z-1", { intents: all, kind: "panel", label: "Save" }),
    node("close", "z-0", { intents: ["dismiss"], label: "Close" }),
    node("title", "z-0", { label: "Title" }),
  ],
  version: 1,
};

async function draw(
  bridge?: SceneBridge,
): Promise<{ actions: Action[]; buttons: HTMLButtonElement[] }> {
  const actions: Action[] = [];
  const { container } = await mount(
    <SceneA11yMirror
      bridge={bridge}
      onAction={(intent, { id }: SceneNode) => actions.push([intent, id])}
      spec={spec}
    />,
  );
  return { actions, buttons: [...container.querySelectorAll("button")] };
}

function press(button: HTMLElement, key: string): void {
  button.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, key }));
}

afterEach(unmountAll);

describe("SceneA11yMirror", () => {
  it("lists one real button per node, named by its label", async () => {
    const { buttons } = await draw();
    expect(buttons.map((button) => button.textContent)).toEqual([
      "Save",
      "Close",
      "Title",
    ]);
    expect(buttons.every((button) => button.closest("ul") !== null)).toBe(true);
  });

  it("runs activate on a click", async () => {
    const { actions, buttons } = await draw();
    at(buttons, 0).click();
    expect(actions).toEqual([["activate", "save"]]);
  });

  it.each(
    all
      .filter((intent) => intent !== "activate")
      .flatMap((intent) =>
        intentKeys[intent].map((key): [InputIntentName, string] => [
          intent,
          key,
        ]),
      ),
  )(
    "runs %s on the %s key, the key the intent table lists",
    async (intent, key) => {
      const { actions, buttons } = await draw();
      press(at(buttons, 0), key);
      expect(actions).toEqual([[intent, "save"]]);
    },
  );

  it.each(intentKeys.activate)(
    "leaves the %j key to the button's own click, so it never runs twice",
    async (key) => {
      const { actions, buttons } = await draw();
      press(at(buttons, 0), key);
      expect(actions).toEqual([]);
    },
  );

  it("runs only the intents a node lists", async () => {
    const { actions, buttons } = await draw();
    at(buttons, 1).click();
    press(at(buttons, 1), "ArrowDown");
    press(at(buttons, 1), "Escape");
    expect(actions).toEqual([["dismiss", "close"]]);
  });

  it("marks a node with no activate as disabled and runs nothing from it", async () => {
    const { actions, buttons } = await draw();
    expect(at(buttons, 0).getAttribute("aria-disabled")).toBeNull();
    expect(at(buttons, 1).getAttribute("aria-disabled")).toBe("true");
    expect(at(buttons, 2).getAttribute("aria-disabled")).toBe("true");
    at(buttons, 2).click();
    press(at(buttons, 2), "Escape");
    expect(actions).toEqual([]);
  });

  it("draws its list inside the bridge", async () => {
    const Bridge: SceneBridge = ({ children }) => (
      <div data-bridge="on">{children}</div>
    );
    const { buttons } = await draw(Bridge);
    expect(
      at(buttons, 0).closest("[data-bridge]")?.getAttribute("data-bridge"),
    ).toBe("on");
  });
});

describe("SceneA11yMirror mount point", () => {
  it("stays where it was mounted when events connect to another element", async () => {
    const elsewhere = document.createElement("div");
    document.body.append(elsewhere);
    const { container } = await mount(
      <>
        <SceneA11yMirror onAction={vi.fn()} spec={spec} />
        <ConnectEvents to={elsewhere} />
      </>,
    );
    await act(async () => {
      await Promise.resolve();
    });
    expect(container.querySelectorAll("ul button")).toHaveLength(3);
    expect(elsewhere.querySelector("ul")).toBeNull();
    elsewhere.remove();
  });
});
