"use client";

import {
  createContext,
  type ReactElement,
  type ReactNode,
  use,
  useEffect,
  useRef,
} from "react";

import { useEventCallback } from "./use-event-callback";

/** The four requests an input can make of a component. Each one runs the action a key runs. */
export type InputIntentName = "activate" | "dismiss" | "next" | "previous";

/** Where an intent came from. A key press is not an intent, so it has no source. */
export type IntentSource = "agent" | "gesture" | "voice";

/** A request from a provider. The same shape as `InputIntent` in `@vllnt/ui-core/spatial`. */
export type InputIntent = {
  readonly intent: InputIntentName;
  readonly source: IntentSource;
  /** Visible label of the item to act on (WCAG 2.5.3). Absent: the active item. */
  readonly target?: string;
};

/** Something that watches a source and emits intents. The same shape as `IntentProvider` in `@vllnt/ui-core/spatial`. */
export type IntentProvider = {
  /** Start emitting. Returns stop. Calling stop twice is safe. */
  readonly start: (emit: (intent: InputIntent) => void) => () => void;
};

/** `"handled"` when a target ran the intent, `"ignored"` when none did. */
export type IntentResult = "handled" | "ignored";

/** What a target does for each intent it takes. */
export type IntentHandlers = Readonly<
  Partial<Record<InputIntentName, (intent: InputIntent) => void>>
>;

/** Props for {@link IntentScope}. */
export type IntentScopeProps = {
  readonly children: ReactNode;
  /** Called for every intent, with whether a target ran it. Say "nothing to select" on `"ignored"`. */
  readonly onIntent?: (intent: InputIntent, result: IntentResult) => void;
  /** Started when the scope mounts and stopped when it unmounts. Pass the same array each render (a constant or `useMemo`); a new array restarts the providers. */
  readonly providers?: readonly IntentProvider[];
};

/** Options for {@link useIntentTarget}. */
export type IntentTargetOptions = {
  /** Whether the target takes intents. A closed menu passes `false`. Defaults to `true`. */
  readonly active?: boolean;
  /** The visible labels of the items the target can run. An intent with a `target` skips a target that does not list it. */
  readonly labels?: readonly string[];
};

/**
 * The one form that every label and target takes before a comparison. This
 * copies `normalizeIntentTarget` from `@vllnt/ui-core/spatial`, because the web
 * package ships without the core. A test runs both on every code point and
 * fails if they differ.
 *
 * @param text - A label or a target.
 * @returns The normal form, or `""` when the text holds no word.
 * @example
 * normalizeIntentTarget("Don’t save"); // "don't save"
 */
export function normalizeIntentTarget(text: string): string {
  const words =
    text
      .replaceAll(/\p{Default_Ignorable_Code_Point}/gu, "")
      .normalize("NFKC")
      .toLowerCase()
      .match(/[\p{L}\p{M}\p{N}]+(?:['’-][\p{L}\p{M}\p{N}]+)*/gu) ?? [];
  return words
    .map((word) =>
      Array.from(word, (char) => (char === "’" ? "'" : char)).join(""),
    )
    .join(" ");
}

type Take = (intent: InputIntent) => boolean;

type Taker = { readonly age: number; readonly take: Take };

type Registry = {
  /** An age newer than every age given before. */
  readonly age: () => number;
  readonly dispatch: (intent: InputIntent) => IntentResult;
  readonly register: (take: Take, age: number) => () => void;
};

function createRegistry(): Registry {
  let clock = 0;
  let takers: readonly Taker[] = [];
  return {
    age: () => {
      clock += 1;
      return clock;
    },
    dispatch: (intent) =>
      [...takers]
        .sort((first, second) => second.age - first.age)
        .some(({ take }) => take(intent))
        ? "handled"
        : "ignored",
    register: (take, age) => {
      const taker = { age, take };
      takers = [...takers, taker];
      return () => {
        takers = takers.filter((item) => item !== taker);
      };
    },
  };
}

const ScopeContext = /* @__PURE__ */ createContext<Registry | undefined>(
  undefined,
);

const answersTo = (
  labels: readonly string[] | undefined,
  target: string | undefined,
): boolean => {
  if (target === undefined) return true;
  const wanted = normalizeIntentTarget(target);
  return (
    wanted !== "" &&
    (labels ?? []).some((label) => normalizeIntentTarget(label) === wanted)
  );
};

/**
 * Brings intents from voice, gesture or agent providers to the components
 * below it. Each provider starts when the scope mounts and stops when it
 * unmounts. Without a scope nothing listens, so a page that never mounts one
 * pays nothing and server rendering starts no provider.
 *
 * @example
 * ```tsx
 * <IntentScope providers={providers} onIntent={(intent, result) => {
 *   if (result === "ignored") say("Nothing to select");
 * }}>
 *   <RadialMenu label="Quick actions" defaultOpen>…</RadialMenu>
 * </IntentScope>
 * ```
 *
 * @public
 */
export function IntentScope({
  children,
  onIntent,
  providers,
}: IntentScopeProps): ReactElement {
  const created = useRef<Registry>(undefined);
  created.current ??= createRegistry();
  const registry = created.current;
  const report = useEventCallback(
    (intent: InputIntent, result: IntentResult): void => {
      onIntent?.(intent, result);
    },
  );
  useEffect(() => {
    const stops = (providers ?? []).map((provider) =>
      provider.start((intent) => {
        report(intent, registry.dispatch(intent));
      }),
    );
    return () => {
      stops.forEach((stop) => {
        stop();
      });
    };
  }, [providers, registry, report]);
  return <ScopeContext value={registry}>{children}</ScopeContext>;
}

/**
 * Registers what a component does for each intent. The newest active target
 * that has a handler for the intent runs it. Targets that mount together are
 * ordered as they render: a target inside another is newer than the one around
 * it, so `dismiss` closes the innermost layer first, and a later sibling is
 * newer than an earlier one. A target that turns active again is the newest of
 * all. An intent that names a `target` skips a target whose `labels` lack that
 * label, compared in the form {@link normalizeIntentTarget} gives. Outside an
 * {@link IntentScope} it does nothing.
 *
 * @param handlers - The action for each intent the component takes.
 * @param options - Whether the target is active, and the labels it can run.
 * @example
 * ```tsx
 * useIntentTarget({ dismiss: () => setOpen(false) }, { active: open });
 * ```
 *
 * @public
 */
export function useIntentTarget(
  handlers: IntentHandlers,
  { active = true, labels }: IntentTargetOptions = {},
): void {
  const registry = use(ScopeContext);
  const age = useRef<number>(undefined);
  age.current ??= registry?.age() ?? 0;
  const idle = useRef(false);
  const take = useEventCallback((intent: InputIntent): boolean => {
    const handler = handlers[intent.intent];
    if (handler === undefined || !answersTo(labels, intent.target)) {
      return false;
    }
    handler(intent);
    return true;
  });
  useEffect(() => {
    if (!active) idle.current = true;
    else if (idle.current) {
      idle.current = false;
      age.current = registry?.age() ?? 0;
    }
    return active && registry !== undefined
      ? registry.register(take, age.current ?? 0)
      : undefined;
  }, [active, registry, take]);
}
