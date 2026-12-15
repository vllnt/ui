import type { InputIntent } from "@vllnt/ui-core/spatial";
import { describe, expect, it } from "vitest";

import { createXrIntentProvider } from "./xr";

function setup(): {
  readonly fire: (type: string) => void;
  readonly heard: InputIntent[];
  readonly session: EventTarget;
  readonly start: () => () => void;
} {
  const session = new EventTarget();
  const heard: InputIntent[] = [];
  return {
    fire: (type) => session.dispatchEvent(new Event(type)),
    heard,
    session,
    start: () =>
      createXrIntentProvider(session).start((intent) => heard.push(intent)),
  };
}

describe("createXrIntentProvider", () => {
  it("turns select into activate", () => {
    const { fire, heard, start } = setup();
    start();
    fire("select");
    expect(heard).toEqual([{ intent: "activate", source: "gesture" }]);
  });

  it("turns squeeze into dismiss", () => {
    const { fire, heard, start } = setup();
    start();
    fire("squeeze");
    expect(heard).toEqual([{ intent: "dismiss", source: "gesture" }]);
  });

  it("acts on the release only, never on selectstart or squeezestart", () => {
    const { fire, heard, start } = setup();
    start();
    fire("selectstart");
    fire("squeezestart");
    fire("selectend");
    expect(heard).toEqual([]);
  });

  it("emits nothing before it starts", () => {
    const { fire, heard } = setup();
    fire("select");
    expect(heard).toEqual([]);
  });

  it("stops listening when stopped, and stopping twice is safe", () => {
    const { fire, heard, start } = setup();
    const stop = start();
    stop();
    stop();
    fire("select");
    fire("squeeze");
    expect(heard).toEqual([]);
  });

  it("starts again after a stop without hearing a past event twice", () => {
    const { fire, heard, start } = setup();
    start()();
    start();
    fire("select");
    expect(heard).toHaveLength(1);
  });
});
