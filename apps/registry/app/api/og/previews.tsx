import type { CSSProperties, ReactElement } from "react";

import type { OgPreviewKind } from "@/lib/og-preview-kind";

/**
 * Mini-previews for the component share card. Satori reads inline flexbox
 * styles and nothing else, so each preview is a small drawing of a component shape, not
 * the component itself. The dark palette follows the site's dark theme: pure
 * black page, #262626 hairlines.
 */

export const OG_COLORS = {
  border: "#262626",
  borderStrong: "#404040",
  muted: "#a3a3a3",
  page: "#000000",
  surface: "#0a0a0a",
  surfaceRaised: "#171717",
  text: "#ffffff",
} as const;

const RADIUS = 12;
const FONT_SIZE = 36;

/** What fills the preview frame: a drawn shape, or a real picture later on. */
export type OgPreview =
  | { readonly kind: OgPreviewKind; readonly title: string }
  | { readonly src: string };

const column = (gap: number, style: CSSProperties = {}): CSSProperties => ({
  display: "flex",
  flexDirection: "column",
  gap,
  ...style,
});

const row = (gap: number, style: CSSProperties = {}): CSSProperties => ({
  alignItems: "center",
  display: "flex",
  gap,
  ...style,
});

const surface = (style: CSSProperties = {}): CSSProperties => ({
  backgroundColor: OG_COLORS.surfaceRaised,
  border: `2px solid ${OG_COLORS.border}`,
  borderRadius: RADIUS,
  display: "flex",
  ...style,
});

function Bar({
  color = OG_COLORS.borderStrong,
  height = 20,
  width,
}: {
  readonly color?: string;
  readonly height?: number;
  readonly width: number | string;
}): ReactElement {
  return (
    <div
      style={{
        backgroundColor: color,
        borderRadius: height / 2,
        display: "flex",
        height,
        width,
      }}
    />
  );
}

function Label({
  children,
  color = OG_COLORS.text,
  size = FONT_SIZE,
  weight = 400,
}: {
  readonly children: string;
  readonly color?: string;
  readonly size?: number;
  readonly weight?: 400 | 700;
}): ReactElement {
  return (
    <span
      style={{ color, display: "flex", fontSize: size, fontWeight: weight }}
    >
      {children}
    </span>
  );
}

function ButtonShape({
  label,
  primary,
}: {
  readonly label: string;
  readonly primary: boolean;
}): ReactElement {
  return (
    <div
      style={{
        backgroundColor: primary ? OG_COLORS.text : OG_COLORS.page,
        border: `2px solid ${primary ? OG_COLORS.text : OG_COLORS.borderStrong}`,
        borderRadius: RADIUS,
        color: primary ? OG_COLORS.page : OG_COLORS.text,
        display: "flex",
        fontSize: FONT_SIZE,
        fontWeight: 700,
        padding: "22px 40px",
      }}
    >
      {label}
    </div>
  );
}

function ButtonPreview({ title }: { readonly title: string }): ReactElement {
  return (
    <div style={column(36, { alignItems: "center" })}>
      <div style={row(24)}>
        <ButtonShape label={title} primary />
        <ButtonShape label="Cancel" primary={false} />
      </div>
      <div style={row(24)}>
        <ButtonShape label="Save" primary={false} />
        <ButtonShape label="Next" primary={false} />
        <ButtonShape label="Done" primary />
      </div>
    </div>
  );
}

function InputPreview({ title }: { readonly title: string }): ReactElement {
  return (
    <div style={column(20, { width: 640 })}>
      <Label weight={700}>{title}</Label>
      <div
        style={surface({
          alignItems: "center",
          backgroundColor: OG_COLORS.page,
          border: `2px solid ${OG_COLORS.muted}`,
          gap: 4,
          height: 96,
          padding: "0 28px",
        })}
      >
        <Label color={OG_COLORS.muted}>Type here</Label>
        <div
          style={{
            backgroundColor: OG_COLORS.text,
            display: "flex",
            height: 44,
            width: 3,
          }}
        />
      </div>
      <Bar width={360} />
      <div style={row(20, { marginTop: 28 })}>
        <div
          style={surface({
            alignItems: "center",
            backgroundColor: OG_COLORS.page,
            flex: 1,
            height: 96,
            justifyContent: "space-between",
            padding: "0 28px",
          })}
        >
          <Label color={OG_COLORS.muted}>Select</Label>
          <Label color={OG_COLORS.muted}>v</Label>
        </div>
        <ButtonShape label="Submit" primary />
      </div>
    </div>
  );
}

function CardPreview({ title }: { readonly title: string }): ReactElement {
  return (
    <div
      style={surface({
        flexDirection: "column",
        gap: 28,
        padding: 48,
        width: 660,
      })}
    >
      <div
        style={{
          backgroundColor: OG_COLORS.border,
          borderRadius: RADIUS,
          display: "flex",
          height: 180,
        }}
      />
      <Label size={44} weight={700}>
        {title}
      </Label>
      <div style={column(16)}>
        <Bar width="100%" />
        <Bar width="72%" />
      </div>
      <div style={row(20, { justifyContent: "flex-end" })}>
        <ButtonShape label="Open" primary />
      </div>
    </div>
  );
}

function DialogPreview({ title }: { readonly title: string }): ReactElement {
  return (
    <div
      style={{
        alignItems: "center",
        backgroundColor: "rgba(255, 255, 255, 0.04)",
        border: `2px dashed ${OG_COLORS.border}`,
        borderRadius: RADIUS,
        display: "flex",
        height: 760,
        justifyContent: "center",
        width: 760,
      }}
    >
      <div
        style={surface({
          backgroundColor: OG_COLORS.surface,
          border: `2px solid ${OG_COLORS.borderStrong}`,
          flexDirection: "column",
          gap: 28,
          padding: 48,
          width: 620,
        })}
      >
        <div style={row(16, { justifyContent: "space-between" })}>
          <Label size={44} weight={700}>
            {title}
          </Label>
          <Label color={OG_COLORS.muted}>x</Label>
        </div>
        <div style={column(16)}>
          <Bar width="100%" />
          <Bar width="84%" />
          <Bar width="56%" />
        </div>
        <div style={row(20, { justifyContent: "flex-end", marginTop: 12 })}>
          <ButtonShape label="Cancel" primary={false} />
          <ButtonShape label="Confirm" primary />
        </div>
      </div>
    </div>
  );
}

const TABLE_ROWS = [0.8, 0.55, 0.7, 0.45, 0.62] as const;

function TablePreview({ title }: { readonly title: string }): ReactElement {
  return (
    <div style={surface({ flexDirection: "column", width: 740 })}>
      <div
        style={row(24, {
          borderBottom: `2px solid ${OG_COLORS.border}`,
          justifyContent: "space-between",
          padding: "28px 36px",
        })}
      >
        <Label weight={700}>{title}</Label>
        <Label color={OG_COLORS.muted}>Status</Label>
      </div>
      {TABLE_ROWS.map((fill, index) => (
        <div
          key={fill}
          style={row(24, {
            borderBottom: `2px solid ${
              index === TABLE_ROWS.length - 1 ? "transparent" : OG_COLORS.border
            }`,
            justifyContent: "space-between",
            padding: "30px 36px",
          })}
        >
          <Bar width={Math.round(420 * fill)} />
          <Bar
            color={index % 2 === 0 ? OG_COLORS.text : OG_COLORS.borderStrong}
            height={28}
            width={96}
          />
        </div>
      ))}
    </div>
  );
}

const CHART_BARS = [0.35, 0.6, 0.45, 0.8, 0.55, 0.95, 0.7] as const;

function ChartPreview({ title }: { readonly title: string }): ReactElement {
  return (
    <div
      style={surface({
        flexDirection: "column",
        gap: 40,
        padding: 48,
        width: 740,
      })}
    >
      <div style={column(8)}>
        <Label color={OG_COLORS.muted} size={30}>
          {title}
        </Label>
        <Label size={64} weight={700}>
          12,480
        </Label>
      </div>
      <div
        style={row(24, {
          alignItems: "flex-end",
          borderBottom: `2px solid ${OG_COLORS.borderStrong}`,
          height: 360,
        })}
      >
        {CHART_BARS.map((height, index) => (
          <div
            key={height}
            style={{
              backgroundColor:
                index === CHART_BARS.length - 2
                  ? OG_COLORS.text
                  : OG_COLORS.borderStrong,
              borderRadius: "8px 8px 0 0",
              display: "flex",
              flex: 1,
              height: Math.round(340 * height),
            }}
          />
        ))}
      </div>
    </div>
  );
}

const NAV_ITEMS = [
  { active: true, id: "home" },
  { active: false, id: "docs" },
  { active: false, id: "blocks" },
  { active: false, id: "settings" },
] as const;

function NavPreview({ title }: { readonly title: string }): ReactElement {
  return (
    <div style={surface({ flexDirection: "column", height: 640, width: 780 })}>
      <div
        style={row(24, {
          borderBottom: `2px solid ${OG_COLORS.border}`,
          justifyContent: "space-between",
          padding: "28px 36px",
        })}
      >
        <Label weight={700}>{title}</Label>
        <div style={row(20)}>
          <Bar width={80} />
          <Bar width={80} />
          <Bar color={OG_COLORS.text} width={80} />
        </div>
      </div>
      <div style={{ display: "flex", flex: 1 }}>
        <div
          style={column(20, {
            borderRight: `2px solid ${OG_COLORS.border}`,
            padding: 28,
            width: 240,
          })}
        >
          {NAV_ITEMS.map(({ active, id }) => (
            <div
              key={id}
              style={{
                backgroundColor: active ? OG_COLORS.border : "transparent",
                borderRadius: 8,
                display: "flex",
                padding: "14px 16px",
              }}
            >
              <Bar
                color={active ? OG_COLORS.text : OG_COLORS.borderStrong}
                width={140}
              />
            </div>
          ))}
        </div>
        <div style={column(20, { flex: 1, padding: 36 })}>
          <Bar height={32} width="60%" />
          <Bar width="100%" />
          <Bar width="86%" />
          <div
            style={{
              backgroundColor: OG_COLORS.surface,
              border: `2px solid ${OG_COLORS.border}`,
              borderRadius: RADIUS,
              display: "flex",
              flex: 1,
              marginTop: 12,
            }}
          />
        </div>
      </div>
    </div>
  );
}

function Pill({
  label,
  solid,
}: {
  readonly label: string;
  readonly solid: boolean;
}): ReactElement {
  return (
    <div
      style={{
        backgroundColor: solid ? OG_COLORS.text : OG_COLORS.page,
        border: `2px solid ${solid ? OG_COLORS.text : OG_COLORS.borderStrong}`,
        borderRadius: 9999,
        color: solid ? OG_COLORS.page : OG_COLORS.text,
        display: "flex",
        fontSize: FONT_SIZE,
        padding: "14px 34px",
      }}
    >
      {label}
    </div>
  );
}

function BadgePreview({ title }: { readonly title: string }): ReactElement {
  return (
    <div style={column(32, { alignItems: "center" })}>
      <Pill label={title} solid />
      <div style={row(24)}>
        <Pill label="Active" solid={false} />
        <Pill label="Beta" solid={false} />
      </div>
      <div style={row(24)}>
        <Pill label="New" solid={false} />
        <Pill label="3" solid />
        <Pill label="Draft" solid={false} />
      </div>
    </div>
  );
}

function ChatPreview({ title }: { readonly title: string }): ReactElement {
  return (
    <div style={column(28, { width: 720 })}>
      <div style={{ display: "flex", justifyContent: "flex-end" }}>
        <div
          style={{
            backgroundColor: OG_COLORS.text,
            borderRadius: "28px 28px 6px 28px",
            color: OG_COLORS.page,
            display: "flex",
            fontSize: FONT_SIZE,
            padding: "24px 32px",
          }}
        >
          {title}?
        </div>
      </div>
      <div
        style={surface({
          borderRadius: "28px 28px 28px 6px",
          flexDirection: "column",
          gap: 16,
          padding: 32,
          width: 560,
        })}
      >
        <Bar width="100%" />
        <Bar width="90%" />
        <Bar width="64%" />
      </div>
      <div
        style={surface({
          alignItems: "center",
          backgroundColor: OG_COLORS.page,
          justifyContent: "space-between",
          marginTop: 24,
          padding: "20px 20px 20px 32px",
        })}
      >
        <Label color={OG_COLORS.muted}>Ask anything</Label>
        <ButtonShape label="Send" primary />
      </div>
    </div>
  );
}

function TextPreview({ title }: { readonly title: string }): ReactElement {
  return (
    <div style={column(28, { width: 700 })}>
      <Label size={200} weight={700}>
        Aa
      </Label>
      <Label size={48} weight={700}>
        {title}
      </Label>
      <div style={column(16)}>
        <Bar width="100%" />
        <Bar width="94%" />
        <Bar width="70%" />
      </div>
    </div>
  );
}

function MapPreview({ title }: { readonly title: string }): ReactElement {
  return (
    <div
      style={surface({
        flexDirection: "column",
        gap: 24,
        padding: 36,
        width: 740,
      })}
    >
      <Label weight={700}>{title}</Label>
      <svg height={460} viewBox="0 0 668 460" width={668}>
        {[0, 1, 2, 3, 4, 5].map((index) => (
          <path
            d={`M0 ${String(40 + index * 76)}H668M${String(40 + index * 120)} 0V460`}
            key={index}
            stroke={OG_COLORS.border}
            strokeWidth={2}
          />
        ))}
        <path
          d="M90 380C200 300 220 150 340 170S520 90 580 70"
          fill="none"
          stroke={OG_COLORS.text}
          strokeDasharray="14 12"
          strokeWidth={6}
        />
        <circle cx={90} cy={380} fill={OG_COLORS.text} r={18} />
        <circle cx={340} cy={170} fill={OG_COLORS.muted} r={14} />
        <circle cx={580} cy={70} fill={OG_COLORS.text} r={18} />
      </svg>
    </div>
  );
}

const TIMELINE_STEPS = [
  { done: true, id: "plan" },
  { done: true, id: "build" },
  { done: false, id: "review" },
  { done: false, id: "ship" },
] as const;

function TimelinePreview({ title }: { readonly title: string }): ReactElement {
  return (
    <div style={column(0, { width: 640 })}>
      {TIMELINE_STEPS.map(({ done, id }, index) => (
        <div key={id} style={{ display: "flex", gap: 32 }}>
          <div style={column(0, { alignItems: "center", width: 40 })}>
            <div
              style={{
                backgroundColor: done ? OG_COLORS.text : OG_COLORS.page,
                border: `4px solid ${done ? OG_COLORS.text : OG_COLORS.borderStrong}`,
                borderRadius: 9999,
                display: "flex",
                height: 40,
                width: 40,
              }}
            />
            <div
              style={{
                backgroundColor:
                  index === TIMELINE_STEPS.length - 1
                    ? "transparent"
                    : OG_COLORS.borderStrong,
                display: "flex",
                height: 116,
                width: 4,
              }}
            />
          </div>
          <div style={column(14)}>
            {index === 0 ? (
              <Label weight={700}>{title}</Label>
            ) : (
              <Bar
                color={done ? OG_COLORS.muted : OG_COLORS.borderStrong}
                height={28}
                width={300}
              />
            )}
            <Bar width={440 - index * 60} />
          </div>
        </div>
      ))}
    </div>
  );
}

function initials(title: string): string {
  const words = title.split(/[\s-]+/u).filter(Boolean);
  const letters =
    words.length > 1
      ? `${words[0]?.charAt(0) ?? ""}${words[1]?.charAt(0) ?? ""}`
      : title.slice(0, 2);
  return letters.toUpperCase();
}

function TilePreview({ title }: { readonly title: string }): ReactElement {
  return (
    <div style={column(36, { alignItems: "center" })}>
      <div
        style={{
          alignItems: "center",
          backgroundColor: OG_COLORS.surfaceRaised,
          border: `2px solid ${OG_COLORS.borderStrong}`,
          borderRadius: 48,
          color: OG_COLORS.text,
          display: "flex",
          fontSize: 200,
          fontWeight: 700,
          height: 420,
          justifyContent: "center",
          width: 420,
        }}
      >
        {initials(title)}
      </div>
      <Label color={OG_COLORS.muted} size={40}>
        {`<${title.replaceAll(/\s+/gu, "")} />`}
      </Label>
    </div>
  );
}

const PREVIEWS: Readonly<
  Record<OgPreviewKind, (props: { readonly title: string }) => ReactElement>
> = {
  badge: BadgePreview,
  button: ButtonPreview,
  card: CardPreview,
  chart: ChartPreview,
  chat: ChatPreview,
  dialog: DialogPreview,
  input: InputPreview,
  map: MapPreview,
  nav: NavPreview,
  table: TablePreview,
  text: TextPreview,
  tile: TilePreview,
  timeline: TimelinePreview,
};

/** Inner size of the preview frame, for a picture that fills it. */
const PICTURE_WIDTH = 936;
const PICTURE_HEIGHT = 1064;

/** Longest title a preview prints; the card's heading shows the full one. */
const PREVIEW_TITLE_MAX = 16;

function shortTitle(title: string): string {
  return title.length > PREVIEW_TITLE_MAX
    ? `${title.slice(0, PREVIEW_TITLE_MAX - 1).trimEnd()}\u2026`
    : title;
}

/**
 * The content of the card's preview frame.
 *
 * @param preview - a drawn shape with the component title, or `src`, an image
 *   URL (for example a `data:image/png` screenshot) that fills the frame
 * @returns the satori element for the frame
 */
export function renderPreview(preview: OgPreview): ReactElement {
  if ("src" in preview) {
    return (
      <div
        style={{
          backgroundImage: `url(${preview.src})`,
          backgroundSize: "100% 100%",
          borderRadius: 30,
          display: "flex",
          height: PICTURE_HEIGHT,
          width: PICTURE_WIDTH,
        }}
      />
    );
  }
  const Preview = PREVIEWS[preview.kind];
  return <Preview title={shortTitle(preview.title)} />;
}
