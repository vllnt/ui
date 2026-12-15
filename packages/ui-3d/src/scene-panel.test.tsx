import { createContext, useContext } from "react";

import { act } from "@react-three/test-renderer";
import { IntentScope, useIntentTarget } from "@vllnt/ui";
import { createManualIntentProvider } from "@vllnt/ui-core/spatial";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { SceneBridge } from "./bridge";
import { ScenePanel } from "./scene-panel";
import { ConnectEvents } from "./test-support/connect-events";
import { node } from "./test-support/fixtures";
import { mount, unmountAll } from "./test-support/mount";

const Mood = createContext("no provider");

function ReadMood(): React.ReactElement {
  return <output>{useContext(Mood)}</output>;
}

function DismissTarget({
  onDismiss,
}: {
  readonly onDismiss: () => void;
}): null {
  useIntentTarget({ dismiss: onDismiss }, { active: true });
  return null;
}

const MoodBridge: SceneBridge = ({ children }) => (
  <Mood value="from the bridge">{children}</Mood>
);

afterEach(unmountAll);

describe("ScenePanel", () => {
  it("draws its children as DOM, named after the node and sized in millimetres", async () => {
    const { container } = await mount(
      <ScenePanel node={node("menu")} size={[0.6, 0.4]}>
        <button type="button">Save</button>
      </ScenePanel>,
    );
    const panel = container.querySelector("section");
    expect(panel?.getAttribute("aria-label")).toBe("menu");
    expect(panel?.getAttribute("data-scene-node")).toBe("menu");
    expect(panel?.style.width).toBe("600px");
    expect(panel?.style.height).toBe("400px");
    expect(panel?.querySelector("button")?.textContent).toBe("Save");
  });

  it("does not carry app context into the DOM root, so a bridge has to", async () => {
    const { container } = await mount(
      <Mood value="from the app">
        <ScenePanel node={node("plain")} size={[0.2, 0.2]}>
          <ReadMood />
        </ScenePanel>
      </Mood>,
    );
    expect(container.querySelector("output")?.textContent).toBe("no provider");
  });

  it("gives the children the bridge's context", async () => {
    const { container } = await mount(
      <ScenePanel bridge={MoodBridge} node={node("bridged")} size={[0.2, 0.2]}>
        <ReadMood />
      </ScenePanel>,
    );
    expect(container.querySelector("output")?.textContent).toBe(
      "from the bridge",
    );
  });

  describe("with the real IntentScope from @vllnt/ui", () => {
    /** Draws a panel with a dismiss target in it, sends one dismiss, and counts the runs. */
    async function dismissRuns(scope: "bridge" | "outside"): Promise<number> {
      const provider = createManualIntentProvider();
      const onDismiss = vi.fn();
      const Scope: SceneBridge = ({ children }) => (
        <IntentScope providers={[provider]}>{children}</IntentScope>
      );
      const panel = (
        <ScenePanel
          bridge={scope === "bridge" ? Scope : undefined}
          node={node("p")}
          size={[0.2, 0.2]}
        >
          <DismissTarget onDismiss={onDismiss} />
        </ScenePanel>
      );
      await mount(scope === "outside" ? <Scope>{panel}</Scope> : panel);
      await act(async () => {
        provider.send({ intent: "dismiss", source: "agent" });
      });
      return onDismiss.mock.calls.length;
    }

    it("runs a target inside the panel when the bridge provides the scope", async () => {
      expect(await dismissRuns("bridge")).toBe(1);
    });

    it("does not reach a target when the scope sits outside the panel", async () => {
      expect(await dismissRuns("outside")).toBe(0);
    });
  });
});

describe("ScenePanel mount point", () => {
  it("stays where it was mounted when events connect to another element", async () => {
    const elsewhere = document.createElement("div");
    document.body.append(elsewhere);
    const { container } = await mount(
      <>
        <ScenePanel node={node("steady")} size={[0.2, 0.2]}>
          <button type="button">Save</button>
        </ScenePanel>
        <ConnectEvents to={elsewhere} />
      </>,
    );
    await act(async () => {
      await Promise.resolve();
    });
    expect(container.querySelector("section button")?.textContent).toBe("Save");
    expect(elsewhere.querySelector("section")).toBeNull();
    elsewhere.remove();
  });
});
