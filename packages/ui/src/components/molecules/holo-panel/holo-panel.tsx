"use client";

import {
  type ComponentPropsWithoutRef,
  createContext,
  type ReactNode,
  type Ref,
  use,
  useEffect,
  useId,
  useMemo,
} from "react";

import { cx } from "../../../lib/cx";
import type { MaterialProps } from "../../../lib/material";
import { named } from "../../../lib/named";

/** Most nested glass panels one stack draws. Deeper panels draw solid. */
export const HOLO_MAX_GLASS_LAYERS = 3;

/** The depth roles of `@vllnt/ui-core/scene`, copied because this package ships without ui-core. A test fails if they drift. */
export type HoloDepth = "z-0" | "z-1" | "z-2" | "z-3" | "z-4";

/** The problem shape of `@vllnt/ui-core/agent`, copied for the same reason. */
export type HoloProblem = {
  readonly code?: string;
  readonly message: string;
};

type HoloPhase = "loading" | "ready" | "streaming";

type HoloLabels = Readonly<Partial<Record<HoloPhase, string>>>;

type HoloState =
  | { readonly error: HoloProblem; readonly phase: "error" }
  | { readonly error?: undefined; readonly phase?: HoloPhase };

/** Props for {@link HoloPanel}. */
export type HoloPanelProps = HoloState &
  MaterialProps &
  Omit<
    ComponentPropsWithoutRef<"section">,
    "aria-label" | "aria-labelledby" | "title"
  > & {
    /** Lifts the panel by its depth token. Leave it out for a flat panel. */
    readonly depth?: HoloDepth;
    /** Level of the title heading. Defaults to 2. */
    readonly headingLevel?: 2 | 3 | 4 | 5 | 6;
    /** The words the status region says for each phase. Defaults to English. */
    readonly labels?: HoloLabels;
    readonly ref?: Ref<HTMLElement>;
    /** The visible heading, which also names the panel for every user. */
    readonly title: ReactNode;
  };

type Layers = {
  readonly glass: number;
  readonly solid: boolean;
};

const LayersContext = /* @__PURE__ */ createContext<Layers>({
  glass: 0,
  solid: false,
});

const DEFAULT_LABELS = {
  loading: "Loading",
  ready: "Ready",
  streaming: "Streaming",
} as const satisfies Record<HoloPhase, string>;

const DEPTH_CLASSES = {
  "z-0": "[--holo-lift:var(--depth-z-0-offset)]",
  "z-1": "[--holo-lift:var(--depth-z-1-offset)]",
  "z-2": "[--holo-lift:var(--depth-z-2-offset)]",
  "z-3": "[--holo-lift:var(--depth-z-3-offset)]",
  "z-4": "[--holo-lift:var(--depth-z-4-offset)]",
} as const satisfies Record<HoloDepth, string>;

const warned = /* @__PURE__ */ new Set<string>();

const warnCapped = (): void => {
  const message = `[HoloPanel] A panel sits more than ${HOLO_MAX_GLASS_LAYERS} glass layers deep, so it draws solid. HOLO_MAX_GLASS_LAYERS is ${HOLO_MAX_GLASS_LAYERS}. Flatten the stack or set material="solid" on the outer panel.`;
  if (!warned.has(message)) {
    warned.add(message);
    console.warn(message);
  }
};

type GlassLayer = {
  readonly capped: boolean;
  readonly glass: boolean;
  readonly layers: Layers;
};

/**
 * Decides whether this panel draws glass. A solid panel, parent or `material`
 * makes it solid, and so does sitting past the cap. A solid panel passes
 * solid on to the panels inside it, so the count stays true to what draws.
 */
function useGlassLayer(material: MaterialProps["material"]): GlassLayer {
  const parent = use(LayersContext);
  const wantsGlass = material === "glass" && !parent.solid;
  const capped = wantsGlass && parent.glass >= HOLO_MAX_GLASS_LAYERS;
  const glass = wantsGlass && !capped;
  const layers = useMemo<Layers>(
    () => ({ glass: parent.glass + (glass ? 1 : 0), solid: !glass }),
    [glass, parent.glass],
  );
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" && capped) warnCapped();
  }, [capped]);
  return { capped, glass, layers };
}

type PhaseStatusProps = {
  readonly labels?: HoloLabels;
  readonly phase?: HoloPhase;
};

const PhaseStatus = /* @__PURE__ */ named(
  "PhaseStatus",
  ({ labels, phase }: PhaseStatusProps) => (
    <p
      className={cx(
        "text-xs text-muted-foreground",
        phase === "ready" && "sr-only",
      )}
      role="status"
    >
      {phase === undefined ? "" : (labels?.[phase] ?? DEFAULT_LABELS[phase])}
    </p>
  ),
);

const HoloPanel = /* @__PURE__ */ named(
  "HoloPanel",
  ({
    children,
    className,
    depth,
    error,
    headingLevel = 2,
    labels,
    material = "glass",
    phase,
    ref,
    title,
    ...props
  }: HoloPanelProps) => {
    const headingId = useId();
    const { capped, glass, layers } = useGlassLayer(material);
    const Heading = `h${headingLevel}` as const;
    const busy = phase === "loading" || phase === "streaming";
    const status = phase === "error" ? undefined : phase;

    return (
      <section
        aria-busy={busy || undefined}
        aria-labelledby={headingId}
        className={cx(
          "vllnt-glass vllnt-glass-dense rounded-2xl border p-4 translate-y-[calc(var(--holo-lift,0px)*-1)]",
          depth && DEPTH_CLASSES[depth],
          className,
        )}
        data-capped={capped ? "" : undefined}
        data-depth={depth}
        data-error-code={error?.code}
        data-glass={glass ? "on" : undefined}
        data-material={glass ? "glass" : "solid"}
        data-phase={phase}
        ref={ref}
        {...props}
      >
        <div className="flex items-baseline justify-between gap-2">
          <Heading className="text-sm font-semibold" id={headingId}>
            {title}
          </Heading>
          <PhaseStatus labels={labels} phase={status} />
        </div>
        {error ? (
          <p
            className="mt-2 border-l-2 border-destructive pl-2 text-sm text-foreground"
            role="alert"
          >
            {error.message}
          </p>
        ) : null}
        <LayersContext value={layers}>
          <div className="mt-2">{children}</div>
        </LayersContext>
      </section>
    );
  },
);

export { HoloPanel };
