"use client";

import {
  createContext,
  type ReactElement,
  type ReactNode,
  use,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
} from "react";

import { normalizeIntentTarget } from "@vllnt/ui-core/intent-target";
import type {
  InputIntent,
  InputIntentName,
  IntentProvider,
} from "@vllnt/ui-core/spatial";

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

/** Keeps the latest value in a ref that handlers read at call time. */
function useLatest<TValue>(value: TValue): { readonly current: TValue } {
  const latest = useRef(value);
  useLayoutEffect(() => {
    latest.current = value;
  });
  return latest;
}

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
 * unmounts. Without a scope nothing listens, so an app that never mounts one
 * pays nothing.
 *
 * @example
 * ```tsx
 * <IntentScope providers={providers} onIntent={(intent, result) => {
 *   if (result === "ignored") say("Nothing to select");
 * }}>
 *   <RadialMenu label="Quick actions" defaultOpen>…</RadialMenu>
 * </IntentScope>
 * ```
 */
export function IntentScope({
  children,
  onIntent,
  providers,
}: IntentScopeProps): ReactElement {
  const created = useRef<Registry>(undefined);
  created.current ??= createRegistry();
  const registry = created.current;
  const latest = useLatest(onIntent);
  useEffect(() => {
    const stops = (providers ?? []).map((provider) =>
      provider.start((intent) => {
        const result = registry.dispatch(intent);
        latest.current?.(intent, result);
      }),
    );
    return () => {
      stops.forEach((stop) => {
        stop();
      });
    };
  }, [latest, providers, registry]);
  return <ScopeContext value={registry}>{children}</ScopeContext>;
}

/**
 * Registers what a component does for each intent. The newest active target
 * that has a handler for the intent runs it. Targets that mount together are
 * ordered as they render: a target inside another is newer than the one around
 * it, so `dismiss` closes the innermost layer first, and a later sibling is
 * newer than an earlier one. A target that turns active again is the newest of
 * all. An intent that names a `target` skips a target whose `labels`
 * lack that label, compared in the form `normalizeIntentTarget` gives, from
 * `@vllnt/ui-core/spatial`. Outside an {@link IntentScope} it does nothing.
 *
 * @param handlers - The action for each intent the component takes.
 * @param options - Whether the target is active, and the labels it can run.
 * @example
 * ```tsx
 * useIntentTarget({ dismiss: () => setOpen(false) }, { active: open });
 * ```
 */
export function useIntentTarget(
  handlers: IntentHandlers,
  { active = true, labels }: IntentTargetOptions = {},
): void {
  const registry = use(ScopeContext);
  const latest = useLatest({ handlers, labels });
  const age = useRef<number>(undefined);
  age.current ??= registry?.age() ?? 0;
  const idle = useRef(false);
  const take = useCallback(
    (intent: InputIntent): boolean => {
      const { handlers: current, labels: names } = latest.current;
      const handler = current[intent.intent];
      if (handler === undefined || !answersTo(names, intent.target)) {
        return false;
      }
      handler(intent);
      return true;
    },
    [latest],
  );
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
