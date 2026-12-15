import { type ReactNode, StrictMode } from "react";

import { act, render } from "@testing-library/react";
import {
  createManualIntentProvider,
  type InputIntent as CoreInputIntent,
  type IntentProvider as CoreIntentProvider,
  normalizeIntentTarget as coreNormalize,
} from "@vllnt/ui-core/spatial";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import {
  type InputIntent,
  type IntentHandlers,
  type IntentProvider,
  type IntentResult,
  IntentScope,
  normalizeIntentTarget,
  useIntentTarget,
} from "./intent-scope";

type TargetProps = {
  readonly active?: boolean;
  readonly handlers: IntentHandlers;
  readonly labels?: readonly string[];
};

function Target({ active = true, handlers, labels }: TargetProps): null {
  useIntentTarget(
    handlers,
    labels === undefined ? { active } : { active, labels },
  );
  return null;
}

/** A target that holds other targets, as a menu inside a dialog does. */
function Layer({
  children,
  handlers,
}: {
  readonly children?: ReactNode;
  readonly handlers: IntentHandlers;
}): ReactNode {
  useIntentTarget(handlers);
  return children;
}

const agent = (intent: InputIntent["intent"], target?: string): InputIntent =>
  target === undefined
    ? { intent, source: "agent" }
    : { intent, source: "agent", target };

type Scene = {
  readonly onIntent: ReturnType<
    typeof vi.fn<(intent: InputIntent, result: IntentResult) => void>
  >;
  readonly provider: ReturnType<typeof createManualIntentProvider>;
  readonly send: (intent: InputIntent) => void;
};

/** Gives each target the name of its place in the list, so a rerender keeps the same targets. */
const named = (
  list: readonly TargetProps[],
): readonly { readonly id: string; readonly props: TargetProps }[] =>
  list.map((props, place) => ({ id: `target-${place}`, props }));

function mount(
  ...targets: readonly TargetProps[]
): Scene & { rerender: (...next: readonly TargetProps[]) => void } {
  const provider = createManualIntentProvider();
  const providers = [provider];
  const onIntent = vi.fn<(intent: InputIntent, result: IntentResult) => void>();
  const tree = (list: readonly TargetProps[]) => (
    <IntentScope onIntent={onIntent} providers={providers}>
      {named(list).map(({ id, props }) => (
        <Target key={id} {...props} />
      ))}
    </IntentScope>
  );
  const view = render(tree(targets));
  return {
    onIntent,
    provider,
    rerender: (...next) => {
      view.rerender(tree(next));
    },
    send: (intent) => {
      act(() => {
        provider.send(intent);
      });
    },
  };
}

const counted = (): IntentProvider & {
  readonly started: ReturnType<typeof vi.fn>;
  readonly stopped: ReturnType<typeof vi.fn>;
} => {
  const started = vi.fn();
  const stopped = vi.fn();
  return {
    start: () => {
      started();
      return stopped;
    },
    started,
    stopped,
  };
};

describe("IntentScope", () => {
  it("runs the newest active target and reports the intent handled", () => {
    const older = vi.fn();
    const newer = vi.fn();
    const scene = mount(
      { handlers: { next: older } },
      { handlers: { next: newer } },
    );
    scene.send(agent("next"));
    expect(newer).toHaveBeenCalledWith({ intent: "next", source: "agent" });
    expect(older).not.toHaveBeenCalled();
    expect(scene.onIntent).toHaveBeenCalledWith(agent("next"), "handled");
  });

  it("skips a target that is not active", () => {
    const older = vi.fn();
    const newer = vi.fn();
    const scene = mount(
      { handlers: { next: older } },
      { active: false, handlers: { next: newer } },
    );
    scene.send(agent("next"));
    expect(older).toHaveBeenCalledTimes(1);
    expect(newer).not.toHaveBeenCalled();
  });

  it("makes a target that turns active again the newest", () => {
    const first = vi.fn();
    const second = vi.fn();
    const scene = mount(
      { active: true, handlers: { next: first } },
      { active: true, handlers: { next: second } },
    );
    scene.rerender(
      { active: false, handlers: { next: first } },
      { active: true, handlers: { next: second } },
    );
    scene.rerender(
      { active: true, handlers: { next: first } },
      { active: true, handlers: { next: second } },
    );
    scene.send(agent("next"));
    expect(first).toHaveBeenCalledTimes(1);
    expect(second).not.toHaveBeenCalled();
  });

  describe("targets that mount together", () => {
    function nested(outer: IntentHandlers, inner: IntentHandlers): Scene {
      const provider = createManualIntentProvider();
      const providers = [provider];
      const onIntent =
        vi.fn<(intent: InputIntent, result: IntentResult) => void>();
      render(
        <IntentScope onIntent={onIntent} providers={providers}>
          <Layer handlers={outer}>
            <Layer handlers={inner} />
          </Layer>
        </IntentScope>,
      );
      return {
        onIntent,
        provider,
        send: (intent) => {
          act(() => {
            provider.send(intent);
          });
        },
      };
    }

    it("runs the innermost target first, so dismiss closes the top layer", () => {
      const outer = vi.fn();
      const inner = vi.fn();
      const scene = nested({ dismiss: outer }, { dismiss: inner });
      scene.send(agent("dismiss"));
      expect(inner).toHaveBeenCalledTimes(1);
      expect(outer).not.toHaveBeenCalled();
    });

    it("keeps the order when React renders every component twice", () => {
      const outer = vi.fn();
      const inner = vi.fn();
      const provider = createManualIntentProvider();
      render(
        <StrictMode>
          <IntentScope providers={[provider]}>
            <Layer handlers={{ dismiss: outer }}>
              <Layer handlers={{ dismiss: inner }} />
            </Layer>
          </IntentScope>
        </StrictMode>,
      );
      act(() => {
        provider.send(agent("dismiss"));
      });
      expect(inner).toHaveBeenCalledTimes(1);
      expect(outer).not.toHaveBeenCalled();
    });

    it("reaches the outer target for an intent the inner one does not take", () => {
      const outer = vi.fn();
      const scene = nested({ dismiss: outer }, { next: vi.fn() });
      scene.send(agent("dismiss"));
      expect(outer).toHaveBeenCalledTimes(1);
    });

    it("ranks a later sibling above the children of an earlier target", () => {
      const child = vi.fn();
      const sibling = vi.fn();
      const provider = createManualIntentProvider();
      render(
        <IntentScope providers={[provider]}>
          <Layer handlers={{}}>
            <Layer handlers={{ dismiss: child }} />
          </Layer>
          <Layer handlers={{ dismiss: sibling }} />
        </IntentScope>,
      );
      act(() => {
        provider.send(agent("dismiss"));
      });
      expect(sibling).toHaveBeenCalledTimes(1);
      expect(child).not.toHaveBeenCalled();
    });
  });

  it("asks an older target when the newest has no handler for the intent", () => {
    const older = vi.fn();
    const scene = mount(
      { handlers: { dismiss: older } },
      { handlers: { next: vi.fn() } },
    );
    scene.send(agent("dismiss"));
    expect(older).toHaveBeenCalledTimes(1);
  });

  it("reports an intent no target handles as ignored", () => {
    const scene = mount({ handlers: { next: vi.fn() } });
    scene.send(agent("dismiss"));
    expect(scene.onIntent).toHaveBeenCalledWith(agent("dismiss"), "ignored");
  });

  it("reports an intent as ignored when no target is registered", () => {
    const scene = mount();
    scene.send(agent("activate"));
    expect(scene.onIntent).toHaveBeenCalledWith(agent("activate"), "ignored");
  });

  it("reaches the latest handler without registering again", () => {
    const stale = vi.fn();
    const fresh = vi.fn();
    const scene = mount({ handlers: { next: stale } });
    scene.rerender({ handlers: { next: fresh } });
    scene.send(agent("next"));
    expect(fresh).toHaveBeenCalledTimes(1);
    expect(stale).not.toHaveBeenCalled();
  });

  describe("a target label", () => {
    it("picks the target that has that label, whatever its age", () => {
      const copy = vi.fn();
      const paste = vi.fn();
      const scene = mount(
        { handlers: { activate: copy }, labels: ["Copy"] },
        { handlers: { activate: paste }, labels: ["Paste"] },
      );
      scene.send(agent("activate", "copy"));
      expect(copy).toHaveBeenCalledWith(agent("activate", "copy"));
      expect(paste).not.toHaveBeenCalled();
      expect(scene.onIntent).toHaveBeenLastCalledWith(
        agent("activate", "copy"),
        "handled",
      );
    });

    it.each([
      ["a different case and punctuation", " COPY. "],
      ["a soft hyphen", "Co­py"],
      ["a zero width space", "Co​py"],
      ["fullwidth letters", "Ｃｏｐｙ"],
    ])("matches %s", (_name, target) => {
      const copy = vi.fn();
      const scene = mount({ handlers: { activate: copy }, labels: ["Copy"] });
      scene.send(agent("activate", target));
      expect(copy).toHaveBeenCalledTimes(1);
    });

    it("matches a label that hides characters", () => {
      const copy = vi.fn();
      const scene = mount({ handlers: { activate: copy }, labels: ["Co​py"] });
      scene.send(agent("activate", "copy"));
      expect(copy).toHaveBeenCalledTimes(1);
    });

    it.each([
      ["a label no target has", "share"],
      ["a label that holds no word", "..."],
      ["an empty label", ""],
    ])("ignores %s", (_name, target) => {
      const copy = vi.fn();
      const scene = mount({
        handlers: { activate: copy },
        labels: ["Copy", ""],
      });
      scene.send(agent("activate", target));
      expect(copy).not.toHaveBeenCalled();
      expect(scene.onIntent).toHaveBeenLastCalledWith(
        agent("activate", target),
        "ignored",
      );
    });

    it("never reaches a target that lists no labels", () => {
      const quiet = vi.fn();
      const scene = mount({ handlers: { activate: quiet } });
      scene.send(agent("activate", "copy"));
      expect(quiet).not.toHaveBeenCalled();
      expect(scene.onIntent).toHaveBeenLastCalledWith(
        agent("activate", "copy"),
        "ignored",
      );
    });

    it("still reaches a target that lists labels when the intent has none", () => {
      const copy = vi.fn();
      const scene = mount({ handlers: { next: copy }, labels: ["Copy"] });
      scene.send(agent("next"));
      expect(copy).toHaveBeenCalledTimes(1);
    });
  });

  describe("providers", () => {
    it("starts on mount and stops on unmount", () => {
      const provider = counted();
      const providers = [provider];
      const view = render(
        <IntentScope providers={providers}>{null}</IntentScope>,
      );
      expect(provider.started).toHaveBeenCalledTimes(1);
      expect(provider.stopped).not.toHaveBeenCalled();
      view.unmount();
      expect(provider.stopped).toHaveBeenCalledTimes(1);
    });

    it("hears nothing from a provider once the scope unmounts", () => {
      const handler = vi.fn();
      const provider = createManualIntentProvider();
      const view = render(
        <IntentScope providers={[provider]}>
          <Target handlers={{ next: handler }} />
        </IntentScope>,
      );
      view.unmount();
      provider.send(agent("next"));
      expect(handler).not.toHaveBeenCalled();
    });

    it("starts every provider it is given", () => {
      const providers = [counted(), counted()];
      render(<IntentScope providers={providers}>{null}</IntentScope>);
      expect(providers.map(({ started }) => started.mock.calls.length)).toEqual(
        [1, 1],
      );
    });
  });

  describe("without a scope", () => {
    it("registers nothing and throws nothing", () => {
      const handler = vi.fn();
      const provider = createManualIntentProvider();
      const start = vi.spyOn(provider, "start");
      render(<Target handlers={{ next: handler }} />);
      provider.send(agent("next"));
      expect(start).not.toHaveBeenCalled();
      expect(handler).not.toHaveBeenCalled();
    });

    it("starts no provider on the server", () => {
      const provider = createManualIntentProvider();
      const start = vi.spyOn(provider, "start");
      const html = renderToString(
        <IntentScope providers={[provider]}>
          <p>hello</p>
        </IntentScope>,
      );
      expect(html).toContain("hello");
      expect(start).not.toHaveBeenCalled();
    });
  });
});

describe("the web types and the core types", () => {
  it("accept each other's values", () => {
    const fromCore: CoreInputIntent = {
      intent: "next",
      source: "voice",
      target: "x",
    };
    const fromWeb: InputIntent = fromCore;
    const backToCore: CoreInputIntent = fromWeb;
    const coreProvider: CoreIntentProvider = createManualIntentProvider();
    const webProvider: IntentProvider = coreProvider;
    const backProvider: CoreIntentProvider = webProvider;
    expect([backToCore.intent, typeof backProvider.start]).toEqual([
      "next",
      "function",
    ]);
  });
});

describe("normalizeIntentTarget", () => {
  it.each([
    "Copy",
    "  Copy.  ",
    "Save   as\tdraft",
    "Don’t save",
    "Don't Save",
    "built-in",
    "built­-in",
    "Café",
    "e‍́",
    "Ｃｏ­py ﬁle",
    "Step ①",
    "Ⅳ",
    "İstanbul ǅ ẞ K",
    "",
    "...",
    "日本語 テスト",
    "😀 ok",
  ])("gives the form the core gives for %j", (text) => {
    expect(normalizeIntentTarget(text)).toBe(coreNormalize(text));
  });

  it("gives the form the core gives for every code point", () => {
    const differing = Array.from({ length: 1_114_112 }, (_, point) => point)
      .filter((point) => point < 55_296 || point > 57_343)
      .filter((point) => {
        const text = `a${String.fromCodePoint(point)}b`;
        return normalizeIntentTarget(text) !== coreNormalize(text);
      })
      .map((point) => point.toString(16));
    expect(differing).toEqual([]);
  }, 60_000);
});
