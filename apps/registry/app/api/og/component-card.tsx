import type { ReactElement } from "react";

import { truncateText } from "@/lib/og-templates";

import { OG_COLORS, type OgPreview, renderPreview } from "./previews";

/** What the component share card shows. */
export type ComponentCardProps = {
  readonly category?: string;
  readonly description?: string;
  /** True when the component also ships a React Native renderer. */
  readonly native: boolean;
  /** Site path of the component page, printed in the footer. */
  readonly path?: string;
  readonly preview: OgPreview;
  readonly title: string;
  /** The released library version, e.g. `0.4.0`. */
  readonly version: string;
};

const PADDING = 96;
const PREVIEW_WIDTH = 940;
const DESCRIPTION_MAX = 150;
const TITLE_MAX = 44;

/**
 * Title size by length: short names fill the column, long ones wrap to two
 * lines at most.
 *
 * @param title - the displayed title
 * @returns the font size in px
 */
function titleSize(title: string): number {
  if (title.length <= 12) return 136;
  if (title.length <= 20) return 112;
  return 88;
}

function Chip({
  label,
  strong = false,
}: {
  readonly label: string;
  readonly strong?: boolean;
}): ReactElement {
  return (
    <div
      style={{
        backgroundColor: strong ? OG_COLORS.text : OG_COLORS.page,
        border: `2px solid ${strong ? OG_COLORS.text : OG_COLORS.borderStrong}`,
        borderRadius: 9999,
        color: strong ? OG_COLORS.page : OG_COLORS.text,
        display: "flex",
        fontSize: 36,
        fontWeight: strong ? 700 : 400,
        padding: "10px 30px",
      }}
    >
      {label}
    </div>
  );
}

/** The site icon's chevron mark (see `app/icon.svg`) and the wordmark. */
function Brand(): ReactElement {
  return (
    <div style={{ alignItems: "center", display: "flex", gap: 28 }}>
      <svg fill="none" height={72} viewBox="0 0 32 32" width={72}>
        <rect fill={OG_COLORS.surfaceRaised} height={32} rx={7} width={32} />
        <path
          d="M7.5 9L16 23L24.5 9"
          stroke={OG_COLORS.text}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={3.2}
        />
      </svg>
      <span style={{ color: OG_COLORS.text, fontSize: 48, fontWeight: 700 }}>
        vllnt/ui
      </span>
    </div>
  );
}

function Heading({
  category,
  description,
  native,
  title,
  version,
}: Omit<ComponentCardProps, "path" | "preview">): ReactElement {
  const displayTitle = truncateText(title, TITLE_MAX);
  const displayDescription = description
    ? truncateText(description, DESCRIPTION_MAX)
    : undefined;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 48 }}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 20 }}>
        <Chip label={`v${version}`} strong />
        {category ? <Chip label={category.replaceAll("-", " ")} /> : undefined}
        <Chip label={native ? "Web · Native" : "Web"} />
      </div>
      <div
        style={{
          display: "flex",
          fontSize: titleSize(displayTitle),
          fontWeight: 700,
          letterSpacing: "-0.04em",
          lineHeight: 1.1,
        }}
      >
        {displayTitle}
      </div>
      {displayDescription ? (
        <div
          style={{
            color: OG_COLORS.muted,
            display: "flex",
            fontSize: 44,
            lineHeight: 1.4,
          }}
        >
          {displayDescription}
        </div>
      ) : undefined}
    </div>
  );
}

/**
 * The 2400×1260 share card of a component page: brand, version, category and
 * platform chips, title and description on the left, a drawn preview of the
 * component on the right.
 *
 * @param props - the card content
 * @returns the satori element
 */
export function ComponentCard({
  path,
  preview,
  ...heading
}: ComponentCardProps): ReactElement {
  return (
    <div
      style={{
        backgroundColor: OG_COLORS.page,
        color: OG_COLORS.text,
        display: "flex",
        fontFamily: "JetBrains Mono",
        gap: PADDING,
        height: "100%",
        padding: PADDING,
        width: "100%",
      }}
    >
      <div
        style={{
          display: "flex",
          flex: 1,
          flexDirection: "column",
          justifyContent: "space-between",
        }}
      >
        <Brand />
        <Heading {...heading} />
        <span style={{ color: OG_COLORS.muted, display: "flex", fontSize: 36 }}>
          {path ? `ui.vllnt.com${path}` : "ui.vllnt.com"}
        </span>
      </div>
      <div
        style={{
          alignItems: "center",
          backgroundColor: OG_COLORS.surface,
          border: `2px solid ${OG_COLORS.border}`,
          borderRadius: 32,
          display: "flex",
          justifyContent: "center",
          width: PREVIEW_WIDTH,
        }}
      >
        {renderPreview(preview)}
      </div>
    </div>
  );
}
