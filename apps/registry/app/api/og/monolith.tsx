import { VllntMark } from "@vllnt/ui";
import type { ReactElement } from "react";

import { cardText, fitText, printLine } from "@/lib/og-fit";

/** The card size: 1200×630, the size every vllnt site's share card uses. */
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

/** The site brand "ui" and the V mark at 0.55em on its baseline, 0.4em apart. */
const BRAND_SIZE = 40;

/**
 * Title steps, largest first: one line at 88px, then two at 72 and 56, then
 * three at 48, clamped with "…".
 */
const TITLE_STEPS = [
  { lineHeight: 1.05, maxLines: 1, size: 88 },
  { lineHeight: 1.08, maxLines: 2, size: 72 },
  { lineHeight: 1.1, maxLines: 2, size: 56 },
  { lineHeight: 1.12, maxLines: 3, size: 48 },
] as const;
const TITLE_TRACKING = -0.02;

const DESCRIPTION_STEPS = [{ lineHeight: 1.4, maxLines: 2, size: 24 }] as const;

/** The watermark: the V mark, far larger than the card is tall, bleeding off the right edge. */
const WATERMARK_HEIGHT = 720;
const WATERMARK_OPACITY = 0.14;

/** What the Monolith card prints. Every string is already localized. */
export type MonolithCardProps = {
  /** Muted line under the title, e.g. the component's purpose. */
  readonly description?: string;
  /** Top-right label without brackets, e.g. "COMPONENT". */
  readonly eyebrow: string;
  /** Bottom-left facts, joined with " · ", e.g. ["v0.4.0", "Form", "Web + Native"]. */
  readonly facts: readonly string[];
  /** Bottom-right host, e.g. "ui.vllnt.com". */
  readonly host: string;
  readonly title: string;
};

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
 * The V mark of @vllnt/ui at any height: the atom, resized with `style`.
 *
 * @param props - the mark height in px and the colour its shades are opacities of
 * @returns the mark
 */
function Mark({
  color,
  height,
}: {
  readonly color: string;
  readonly height: number;
}): ReactElement {
  return (
    <VllntMark
      size={MARK_PROBE_SIZE}
      style={{ color, height, width: height * MARK_ASPECT }}
    />
  );
}

function Lockup(): ReactElement {
  return (
    <div
      style={{
        alignItems: "flex-end",
        display: "flex",
        fontSize: BRAND_SIZE,
        fontWeight: 500,
        gap: 0.4 * BRAND_SIZE,
        lineHeight: 1,
      }}
    >
      <div style={{ display: "flex", marginBottom: 0.14 * BRAND_SIZE }}>
        <Mark color={COLOR.foreground} height={0.55 * BRAND_SIZE} />
      </div>
      <span>ui</span>
    </div>
  );
}

function Lines({
  color,
  lineHeight,
  lines,
  size,
  tracking = 0,
  weight,
}: {
  readonly color: string;
  readonly lineHeight: number;
  readonly lines: readonly string[];
  readonly size: number;
  readonly tracking?: number;
  readonly weight: 400 | 500;
}): ReactElement {
  return (
    <div style={{ color, display: "flex", flexDirection: "column" }}>
      {lines.map((line, index) => (
        <span
          key={`${String(index)}-${line}`}
          style={{
            fontSize: size,
            fontWeight: weight,
            letterSpacing: `${String(tracking)}em`,
            lineHeight,
            whiteSpace: "pre",
          }}
        >
          {printLine(line)}
        </span>
      ))}
    </div>
  );
}

function Watermark(): ReactElement {
  return (
    <div
      style={{
        display: "flex",
        opacity: WATERMARK_OPACITY,
        position: "absolute",
        right: -96,
        top: -48,
      }}
    >
      <Mark color={COLOR.foreground} height={WATERMARK_HEIGHT} />
    </div>
  );
}

function TopRow({ eyebrow }: { readonly eyebrow: string }): ReactElement {
  return (
    <div
      style={{
        alignItems: "flex-start",
        display: "flex",
        justifyContent: "space-between",
      }}
    >
      <Lockup />
      <span
        style={{ color: COLOR.muted, fontSize: 22, letterSpacing: "0.08em" }}
      >
        {`[ ${cardText(eyebrow)} ]`}
      </span>
    </div>
  );
}

function Heading({
  description,
  title,
}: Pick<MonolithCardProps, "description" | "title">): ReactElement {
  const fittedTitle = fitText(cardText(title), TITLE_STEPS, {
    tracking: TITLE_TRACKING,
    width: CONTENT_WIDTH,
  });
  const cleanDescription = description ? cardText(description) : "";
  const fittedDescription = cleanDescription
    ? fitText(cleanDescription, DESCRIPTION_STEPS, { width: CONTENT_WIDTH })
    : undefined;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <Lines
        color={COLOR.foreground}
        lineHeight={fittedTitle.lineHeight}
        lines={fittedTitle.lines}
        size={fittedTitle.size}
        tracking={TITLE_TRACKING}
        weight={500}
      />
      {fittedDescription ? (
        <Lines
          color={COLOR.muted}
          lineHeight={fittedDescription.lineHeight}
          lines={fittedDescription.lines}
          size={fittedDescription.size}
          weight={400}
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
    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      <div
        style={{
          backgroundColor: COLOR.border,
          display: "flex",
          height: 1,
          width: "100%",
        }}
      />
      <div
        style={{
          color: COLOR.muted,
          display: "flex",
          fontSize: 22,
          justifyContent: "space-between",
          lineHeight: 1,
        }}
      >
        <span>{facts.map((fact) => cardText(fact)).join(" · ")}</span>
        <span>{host}</span>
      </div>
    </div>
  );
}

/**
 * Direction A, "Monolith": pure black, a large V watermark bleeding off the
 * right edge, the lockup top-left and the eyebrow top-right, the title low,
 * a hairline, then the facts on the left and the host on the right. The card
 * breaks its text with monospace math (see `lib/og-fit.ts`), so the renderer
 * never wraps it.
 *
 * @param props - the card's localized text
 * @returns the 1200×630 card element
 * @example
 * <MonolithCard eyebrow="COMPONENT" facts={["v0.4.0", "Form", "Web"]} host="ui.vllnt.com" title="Button" />
 */
export function MonolithCard({
  description,
  eyebrow,
  facts,
  host,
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
      <Watermark />
      <TopRow eyebrow={eyebrow} />
      <div style={{ display: "flex", flexDirection: "column", gap: 32 }}>
        <Heading description={description} title={title} />
        <Footer facts={facts} host={host} />
      </div>
    </div>
  );
}
