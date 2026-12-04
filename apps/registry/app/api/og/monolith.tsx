import { VllntMark } from "@vllnt/ui";
import type { ReactElement } from "react";

import {
  cardText,
  type FitResult,
  type FitStep,
  fitText,
  printLine,
} from "@/lib/og-fit";
import type { OgSketchKind } from "@/lib/og-sketch-kind";

import { Sketch } from "./sketches";

/**
 * The vllnt share card, direction A "Monolith", to the cross-site card rules:
 * every number below comes from them. All values are px on a 1200×630 PNG.
 */

export const CARD_WIDTH = 1200;
export const CARD_HEIGHT = 630;

/** @vllnt/ui 0.4.0 dark tokens, as hex (the renderer reads no CSS). */
const COLOR = {
  background: "#000000",
  border: "#262626",
  foreground: "#ffffff",
  muted: "#a3a3a3",
} as const;

/** Safe insets: social apps crop and round the edges. */
const INSET_X = 72;
const INSET_Y = 60;
const CONTENT_WIDTH = CARD_WIDTH - 2 * INSET_X;

/** The brand word "ui"; the V mark is 0.55 of its size, on its baseline. */
const BRAND = { letterSpacing: "-0.01em", markHeight: 22, size: 40 } as const;

/** What the card shows, which sets the title's size steps. */
export type CardKind = "home" | "item" | "section";

/**
 * Title steps per kind, largest first. The first step whose balanced wrap
 * fits its line budget wins; the last one clamps with "…".
 */
const TITLE_STEPS: Record<CardKind, readonly [FitStep, ...FitStep[]]> = {
  home: [
    { lineHeight: 1.04, maxLines: 2, size: 104 },
    { lineHeight: 1.06, maxLines: 2, size: 88 },
    { lineHeight: 1.1, maxLines: 3, size: 72 },
  ],
  item: [
    { lineHeight: 1.05, maxLines: 1, size: 88 },
    { lineHeight: 1.08, maxLines: 2, size: 72 },
    { lineHeight: 1.1, maxLines: 2, size: 56 },
    { lineHeight: 1.12, maxLines: 3, size: 48 },
  ],
  section: [
    { lineHeight: 1.06, maxLines: 2, size: 88 },
    { lineHeight: 1.1, maxLines: 3, size: 72 },
    { lineHeight: 1.12, maxLines: 3, size: 60 },
  ],
};

/** The lead under the title: 28px, at most two lines of a 900px measure. */
const LEAD = {
  maxWidth: 900,
  steps: [{ lineHeight: 1.4, maxLines: 2, size: 28 }],
} as const;

/**
 * The background V: 700 tall, bleeding off the top right. Each path keeps
 * its ASCII ink density (0.25, 0.5, 0.75 or 1) as its opacity, and the whole
 * mark multiplies it by this value, a quiet texture: the brightest cell is
 * about 20/255 on black.
 */
export const OG_MARK_OPACITY = 0.08;
const WATERMARK = { height: 700, right: -64, top: -12 } as const;

/**
 * The item picture slot: a component sketch in a 480×330 box on the right,
 * 48px from the title column. The top row and the footer keep the full
 * width; with a picture, the background V is not drawn.
 */
const PICTURE_GAP = 48;
export const PICTURE = {
  height: 330,
  left: CARD_WIDTH - INSET_X - 480,
  radius: 8,
  top: 132,
  width: 480,
} as const;

/** The title and lead column beside the picture: 1056 − 480 − 48 = 528. */
export const PICTURE_COLUMN_WIDTH = CONTENT_WIDTH - PICTURE.width - PICTURE_GAP;

/** The title a card prints when nothing of its own title is drawable. */
export const FALLBACK_TITLE = "VLLNT UI";

/** What the Monolith card prints. Every string is already localized. */
export type MonolithCardProps = {
  /** The lead under the title, e.g. the component's purpose. */
  readonly description?: string;
  /** Top-right label without brackets, e.g. "COMPONENT". */
  readonly eyebrow: string;
  /** Bottom-left facts, e.g. ["v0.4.0", "Form", "Web + Native"]. */
  readonly facts: readonly string[];
  /** Bottom-right host, e.g. "ui.vllnt.com". */
  readonly host: string;
  readonly kind: CardKind;
  /** The component sketch in the picture slot; none keeps the text card. */
  readonly sketch?: OgSketchKind;
  readonly title: string;
};

/**
 * The title as the card prints it: {@link cardText}, or
 * {@link FALLBACK_TITLE} when the title has no drawable character, e.g. an
 * all-emoji or all-CJK title.
 *
 * @param title - the requested title
 * @returns a title with at least one glyph
 * @example
 * cardTitle("📈"); // "VLLNT UI"
 */
export function cardTitle(title: string): string {
  return cardText(title) || FALLBACK_TITLE;
}

/**
 * The title fitted to the card's text column: the full content width, or
 * {@link PICTURE_COLUMN_WIDTH} beside a sketch.
 *
 * @param card - the title, the card kind and the sketch, if any
 * @returns the fitted lines and the step that won
 * @example
 * fitCardTitle({ kind: "item", sketch: "table", title: "Data Table" }).size; // 56
 */
export function fitCardTitle({
  kind,
  sketch,
  title,
}: Pick<MonolithCardProps, "kind" | "sketch" | "title">): FitResult {
  return fitText(cardTitle(title), TITLE_STEPS[kind], {
    width: sketch ? PICTURE_COLUMN_WIDTH : CONTENT_WIDTH,
  });
}

/** The atom's largest size, used to read the mark's width over its height. */
const MARK_PROBE_SIZE = 32;

/**
 * The V mark's width over its height. The atom draws three sizes, and the
 * `width` it sets for one of them carries the aspect.
 *
 * @returns the aspect ratio
 */
function markAspect(): number {
  const props: unknown = VllntMark({ size: MARK_PROBE_SIZE }).props;
  const width =
    typeof props === "object" &&
    props !== null &&
    "width" in props &&
    typeof props.width === "number"
      ? props.width
      : MARK_PROBE_SIZE;
  return width / MARK_PROBE_SIZE;
}

const MARK_ASPECT = markAspect();

/**
 * The V mark of @vllnt/ui at any height: the atom, resized with `style`. It
 * draws in white, and its shades are opacities of that colour.
 *
 * @param props - the mark height in px
 * @returns the mark
 */
function Mark({ height }: { readonly height: number }): ReactElement {
  return (
    <VllntMark
      size={MARK_PROBE_SIZE}
      style={{
        color: COLOR.foreground,
        height,
        width: height * MARK_ASPECT,
      }}
    />
  );
}

function Watermark(): ReactElement {
  return (
    <div
      style={{
        display: "flex",
        opacity: OG_MARK_OPACITY,
        position: "absolute",
        right: WATERMARK.right,
        top: WATERMARK.top,
      }}
    >
      <Mark height={WATERMARK.height} />
    </div>
  );
}

function Picture({ kind }: { readonly kind: OgSketchKind }): ReactElement {
  return (
    <div
      style={{
        backgroundColor: COLOR.background,
        border: `1px solid ${COLOR.border}`,
        borderRadius: PICTURE.radius,
        display: "flex",
        height: PICTURE.height,
        left: PICTURE.left,
        position: "absolute",
        top: PICTURE.top,
        width: PICTURE.width,
      }}
    >
      <Sketch kind={kind} />
    </div>
  );
}

function Lockup(): ReactElement {
  return (
    <div style={{ alignItems: "flex-end", display: "flex" }}>
      <div style={{ display: "flex", marginBottom: 6, marginRight: 16 }}>
        <Mark height={BRAND.markHeight} />
      </div>
      <span
        style={{
          fontSize: BRAND.size,
          fontWeight: 600,
          letterSpacing: BRAND.letterSpacing,
          lineHeight: 1,
        }}
      >
        ui
      </span>
    </div>
  );
}

function TopRow({ eyebrow }: { readonly eyebrow: string }): ReactElement {
  return (
    <div
      style={{
        alignItems: "center",
        display: "flex",
        justifyContent: "space-between",
      }}
    >
      <Lockup />
      <span
        style={{
          color: COLOR.muted,
          fontSize: 22,
          letterSpacing: "0.08em",
        }}
      >
        {`[ ${cardText(eyebrow).toUpperCase()} ]`}
      </span>
    </div>
  );
}

/** One element per fitted line, so the renderer never wraps the text. */
function Lines({
  lines,
  style,
}: {
  readonly lines: readonly string[];
  readonly style: Readonly<Record<string, number | string>>;
}): ReactElement {
  return (
    <div style={{ display: "flex", flexDirection: "column", ...style }}>
      {lines.map((line, index) => (
        <div
          key={`${String(index)}-${line}`}
          style={{ display: "flex", whiteSpace: "pre" }}
        >
          {printLine(line)}
        </div>
      ))}
    </div>
  );
}

function Heading({
  description,
  kind,
  sketch,
  title,
}: Pick<
  MonolithCardProps,
  "description" | "kind" | "sketch" | "title"
>): ReactElement {
  const fittedTitle = fitCardTitle({ kind, sketch, title });
  const leadWidth = sketch ? PICTURE_COLUMN_WIDTH : LEAD.maxWidth;
  const lead = description ? cardText(description) : "";
  const fittedLead = lead
    ? fitText(lead, LEAD.steps, { width: leadWidth })
    : undefined;

  return (
    <div style={{ display: "flex", flexDirection: "column" }}>
      <Lines
        lines={fittedTitle.lines}
        style={{
          color: COLOR.foreground,
          fontSize: fittedTitle.size,
          fontWeight: 500,
          letterSpacing: "-0.02em",
          lineHeight: fittedTitle.lineHeight,
        }}
      />
      {fittedLead ? (
        <Lines
          lines={fittedLead.lines}
          style={{
            color: COLOR.muted,
            fontSize: fittedLead.size,
            fontWeight: 400,
            lineHeight: fittedLead.lineHeight,
            marginTop: 20,
            maxWidth: leadWidth,
          }}
        />
      ) : undefined}
    </div>
  );
}

function Footer({
  facts,
  host,
}: Pick<MonolithCardProps, "facts" | "host">): ReactElement {
  return (
    <div
      style={{
        borderTop: `1px solid ${COLOR.border}`,
        display: "flex",
        fontSize: 24,
        justifyContent: "space-between",
        lineHeight: 1,
        marginTop: 36,
        paddingTop: 22,
      }}
    >
      <span style={{ color: COLOR.muted, whiteSpace: "pre" }}>
        {facts.map((fact) => printLine(cardText(fact))).join("  ·  ")}
      </span>
      <span style={{ color: COLOR.foreground }}>{host}</span>
    </div>
  );
}

/**
 * Direction A, "Monolith": pure black, a faint V bleeding off the top right,
 * the lockup top-left and the eyebrow top-right, then at the bottom the
 * title, the lead, and a footer with the facts on the left and the host on
 * the right. With a `sketch`, the sketch takes the picture slot instead of
 * the V, and the title and lead narrow to the column beside it. The card breaks its text with monospace math (see
 * `lib/og-fit.ts`), so the renderer never wraps it.
 *
 * @param props - the card's kind and localized text
 * @returns the 1200×630 card element
 * @example
 * <MonolithCard eyebrow="COMPONENT" facts={["v0.4.0", "Form", "Web"]} host="ui.vllnt.com" kind="item" title="Button" />
 */
export function MonolithCard({
  description,
  eyebrow,
  facts,
  host,
  kind,
  sketch,
  title,
}: MonolithCardProps): ReactElement {
  return (
    <div
      style={{
        backgroundColor: COLOR.background,
        color: COLOR.foreground,
        display: "flex",
        flexDirection: "column",
        fontFamily: "JetBrains Mono",
        height: CARD_HEIGHT,
        justifyContent: "space-between",
        padding: `${String(INSET_Y)}px ${String(INSET_X)}px`,
        position: "relative",
        width: CARD_WIDTH,
      }}
    >
      {sketch ? <Picture kind={sketch} /> : <Watermark />}
      <TopRow eyebrow={eyebrow} />
      <div style={{ display: "flex", flexDirection: "column" }}>
        <Heading
          description={description}
          kind={kind}
          sketch={sketch}
          title={title}
        />
        <Footer facts={facts} host={host} />
      </div>
    </div>
  );
}
