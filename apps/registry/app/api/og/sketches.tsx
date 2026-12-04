import type { ReactElement, ReactNode } from "react";

import type { OgSketchKind } from "@/lib/og-sketch-kind";

/**
 * The share card's component sketches: one wireframe per kind, drawn for the
 * 480×330 picture box. They keep to the card's own colours: black ground,
 * #262626 structure, #a3a3a3 secondary marks and #ffffff for the one thing
 * that matters. Bars stand in for text, so a sketch never needs a glyph.
 */

/** The card's four colours, as the renderer reads no CSS. */
const INK = {
  background: "#000000",
  line: "#262626",
  muted: "#a3a3a3",
  strong: "#ffffff",
} as const;

/** The sketch area inside the 1px border of the 480×330 box. */
export const SKETCH_WIDTH = 478;
export const SKETCH_HEIGHT = 328;

type BarProps = {
  readonly color?: string;
  readonly height?: number;
  readonly width: number;
};

/** A stand-in for a line of text. */
function Bar({
  color = INK.muted,
  height = 10,
  width,
}: BarProps): ReactElement {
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

type FrameProps = {
  readonly children: ReactNode;
  readonly gap?: number;
  readonly justify?: "center" | "flex-start" | "space-between";
};

/** The padded column every sketch draws in. */
function Frame({
  children,
  gap = 16,
  justify = "center",
}: FrameProps): ReactElement {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap,
        height: SKETCH_HEIGHT,
        justifyContent: justify,
        padding: 32,
        width: SKETCH_WIDTH,
      }}
    >
      {children}
    </div>
  );
}

type PillProps = { readonly filled?: boolean; readonly width: number };

function Pill({ filled = false, width }: PillProps): ReactElement {
  return (
    <div
      style={{
        alignItems: "center",
        backgroundColor: filled ? INK.strong : INK.background,
        border: `2px solid ${filled ? INK.strong : INK.muted}`,
        borderRadius: 18,
        display: "flex",
        gap: 10,
        height: 36,
        padding: "0 14px",
      }}
    >
      <div
        style={{
          backgroundColor: filled ? INK.background : INK.strong,
          borderRadius: 5,
          display: "flex",
          height: 10,
          width: 10,
        }}
      />
      <Bar color={filled ? INK.background : INK.muted} width={width} />
    </div>
  );
}

function BadgeSketch(): ReactElement {
  return (
    <Frame gap={22}>
      <div style={{ display: "flex", gap: 14 }}>
        <Pill filled width={64} />
        <Pill width={88} />
        <Pill width={40} />
      </div>
      <div style={{ display: "flex", gap: 14 }}>
        <Pill width={52} />
        <Pill filled width={96} />
      </div>
      <div style={{ display: "flex", gap: 14 }}>
        <Pill width={100} />
        <Pill width={48} />
        <Pill width={56} />
      </div>
    </Frame>
  );
}

type ButtonShapeProps = {
  readonly tone: "ghost" | "outline" | "solid";
  readonly width: number;
};

function ButtonShape({ tone, width }: ButtonShapeProps): ReactElement {
  const solid = tone === "solid";
  return (
    <div
      style={{
        alignItems: "center",
        backgroundColor: solid ? INK.strong : INK.background,
        border: `2px solid ${tone === "outline" ? INK.muted : solid ? INK.strong : INK.background}`,
        borderRadius: 8,
        display: "flex",
        height: 52,
        justifyContent: "center",
        width,
      }}
    >
      <Bar
        color={solid ? INK.background : INK.muted}
        width={Math.round(width * 0.5)}
      />
    </div>
  );
}

function Switch({ on }: { readonly on: boolean }): ReactElement {
  return (
    <div
      style={{
        alignItems: "center",
        backgroundColor: on ? INK.strong : INK.line,
        borderRadius: 16,
        display: "flex",
        height: 32,
        justifyContent: on ? "flex-end" : "flex-start",
        padding: 4,
        width: 56,
      }}
    >
      <div
        style={{
          backgroundColor: on ? INK.background : INK.muted,
          borderRadius: 12,
          display: "flex",
          height: 24,
          width: 24,
        }}
      />
    </div>
  );
}

function ButtonSketch(): ReactElement {
  return (
    <Frame gap={28}>
      <div style={{ display: "flex", gap: 16 }}>
        <ButtonShape tone="solid" width={160} />
        <ButtonShape tone="outline" width={132} />
        <ButtonShape tone="ghost" width={96} />
      </div>
      <div style={{ alignItems: "center", display: "flex", gap: 20 }}>
        <Switch on />
        <Bar width={96} />
        <Switch on={false} />
        <Bar width={72} />
      </div>
    </Frame>
  );
}

function CardSketch(): ReactElement {
  return (
    <Frame>
      <div
        style={{
          border: `2px solid ${INK.muted}`,
          borderRadius: 10,
          display: "flex",
          flexDirection: "column",
          gap: 14,
          padding: 20,
        }}
      >
        <div
          style={{
            backgroundColor: INK.line,
            borderRadius: 6,
            display: "flex",
            height: 100,
          }}
        />
        <Bar color={INK.strong} height={14} width={220} />
        <Bar width={330} />
        <div
          style={{
            alignItems: "center",
            display: "flex",
            justifyContent: "space-between",
          }}
        >
          <Bar width={180} />
          <ButtonShape tone="solid" width={96} />
        </div>
      </div>
    </Frame>
  );
}

const CHART_BARS = [96, 132, 84, 168, 120, 204, 150] as const;
const CHART_PLOT = {
  height: 210,
  lineLift: 22,
  scale: 0.75,
  width: 414,
} as const;

function barHeight(value: number): number {
  return Math.round(value * CHART_PLOT.scale);
}

function ChartSketch(): ReactElement {
  const step = CHART_PLOT.width / CHART_BARS.length;
  const points = CHART_BARS.map(
    (value, index) =>
      `${String(Math.round(step * (index + 0.5)))},${String(CHART_PLOT.height - barHeight(value) - CHART_PLOT.lineLift)}`,
  ).join(" ");
  return (
    <Frame gap={20}>
      <div style={{ display: "flex", gap: 12 }}>
        <Bar color={INK.strong} height={14} width={120} />
        <Bar width={64} />
      </div>
      <div style={{ display: "flex", position: "relative" }}>
        <div
          style={{
            alignItems: "flex-end",
            borderBottom: `2px solid ${INK.line}`,
            display: "flex",
            height: CHART_PLOT.height,
            justifyContent: "space-around",
            width: CHART_PLOT.width,
          }}
        >
          {CHART_BARS.map((value, index) => (
            <div
              key={value}
              style={{
                backgroundColor: index === 5 ? INK.strong : INK.line,
                borderRadius: "4px 4px 0 0",
                display: "flex",
                height: barHeight(value),
                width: 34,
              }}
            />
          ))}
        </div>
        <svg
          height={CHART_PLOT.height}
          style={{ left: 0, position: "absolute", top: 0 }}
          width={CHART_PLOT.width}
        >
          <polyline
            fill="none"
            points={points}
            stroke={INK.muted}
            strokeLinejoin="round"
            strokeWidth={3}
          />
        </svg>
      </div>
    </Frame>
  );
}

type BubbleProps = {
  readonly lines: readonly number[];
  readonly own?: boolean;
};

function Bubble({ lines, own = false }: BubbleProps): ReactElement {
  return (
    <div
      style={{
        alignSelf: own ? "flex-end" : "flex-start",
        backgroundColor: own ? INK.strong : INK.background,
        border: `2px solid ${own ? INK.strong : INK.line}`,
        borderRadius: 14,
        display: "flex",
        flexDirection: "column",
        gap: 10,
        padding: "14px 18px",
      }}
    >
      {lines.map((width) => (
        <Bar
          color={own ? INK.background : INK.muted}
          key={width}
          width={width}
        />
      ))}
    </div>
  );
}

function ChatSketch(): ReactElement {
  return (
    <Frame gap={14} justify="space-between">
      <Bubble lines={[220, 160]} />
      <Bubble lines={[180]} own />
      <Bubble lines={[260, 210, 120]} />
      <div
        style={{
          alignItems: "center",
          border: `2px solid ${INK.muted}`,
          borderRadius: 10,
          display: "flex",
          height: 44,
          justifyContent: "space-between",
          padding: "0 8px 0 16px",
        }}
      >
        <Bar color={INK.line} width={180} />
        <div
          style={{
            backgroundColor: INK.strong,
            borderRadius: 6,
            display: "flex",
            height: 28,
            width: 28,
          }}
        />
      </div>
    </Frame>
  );
}

function DialogSketch(): ReactElement {
  return (
    <div
      style={{
        alignItems: "center",
        display: "flex",
        height: SKETCH_HEIGHT,
        justifyContent: "center",
        position: "relative",
        width: SKETCH_WIDTH,
      }}
    >
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 18,
          left: 32,
          position: "absolute",
          top: 32,
        }}
      >
        {[300, 380, 240, 340, 280, 360, 200].map((width) => (
          <Bar color={INK.line} key={width} width={width} />
        ))}
      </div>
      <div
        style={{
          backgroundColor: INK.background,
          border: `2px solid ${INK.muted}`,
          borderRadius: 12,
          display: "flex",
          flexDirection: "column",
          gap: 14,
          padding: 24,
          width: 320,
        }}
      >
        <Bar color={INK.strong} height={14} width={170} />
        <Bar width={260} />
        <Bar width={200} />
        <div
          style={{
            display: "flex",
            gap: 10,
            justifyContent: "flex-end",
            marginTop: 8,
          }}
        >
          <ButtonShape tone="outline" width={92} />
          <ButtonShape tone="solid" width={104} />
        </div>
      </div>
    </div>
  );
}

type FieldProps = {
  readonly focused?: boolean;
  readonly label: number;
  readonly value: number;
};

function Field({ focused = false, label, value }: FieldProps): ReactElement {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <Bar width={label} />
      <div
        style={{
          alignItems: "center",
          border: `2px solid ${focused ? INK.strong : INK.line}`,
          borderRadius: 8,
          display: "flex",
          gap: 4,
          height: 48,
          padding: "0 16px",
        }}
      >
        <Bar color={focused ? INK.strong : INK.muted} width={value} />
        {focused ? (
          <div
            style={{
              backgroundColor: INK.strong,
              display: "flex",
              height: 24,
              width: 2,
            }}
          />
        ) : undefined}
      </div>
    </div>
  );
}

function InputSketch(): ReactElement {
  return (
    <Frame gap={22}>
      <Field label={72} value={160} />
      <Field focused label={104} value={220} />
    </Frame>
  );
}

const MAP_GRID = [60, 130, 200, 270, 340, 410] as const;
const MAP_ROUTE = "40,250 110,210 160,226 220,150 290,170 350,96 420,70";
const MAP_REGION = "300,196 380,180 434,214 424,276 344,290 292,248";

function MapSketch(): ReactElement {
  return (
    <svg height={SKETCH_HEIGHT} width={SKETCH_WIDTH}>
      {MAP_GRID.map((x) => (
        <line
          key={`x${String(x)}`}
          stroke={INK.line}
          strokeWidth={2}
          x1={x}
          x2={x}
          y1={0}
          y2={SKETCH_HEIGHT}
        />
      ))}
      {MAP_GRID.slice(0, 4).map((y) => (
        <line
          key={`y${String(y)}`}
          stroke={INK.line}
          strokeWidth={2}
          x1={0}
          x2={SKETCH_WIDTH}
          y1={y + 10}
          y2={y + 10}
        />
      ))}
      <polygon
        fill={INK.background}
        points={MAP_REGION}
        stroke={INK.muted}
        strokeWidth={2}
      />
      <polyline
        fill="none"
        points={MAP_ROUTE}
        stroke={INK.strong}
        strokeLinejoin="round"
        strokeWidth={4}
      />
      <circle cx={40} cy={250} fill={INK.muted} r={9} />
      <circle
        cx={420}
        cy={70}
        fill={INK.strong}
        r={12}
        stroke={INK.background}
        strokeWidth={4}
      />
    </svg>
  );
}

function NavSketch(): ReactElement {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        height: SKETCH_HEIGHT,
        width: SKETCH_WIDTH,
      }}
    >
      <div
        style={{
          alignItems: "center",
          borderBottom: `2px solid ${INK.line}`,
          display: "flex",
          gap: 22,
          height: 64,
          padding: "0 24px",
        }}
      >
        <Bar color={INK.strong} height={16} width={40} />
        <Bar color={INK.strong} width={56} />
        <Bar width={64} />
        <Bar width={48} />
      </div>
      <div style={{ display: "flex", flexGrow: 1 }}>
        <div
          style={{
            borderRight: `2px solid ${INK.line}`,
            display: "flex",
            flexDirection: "column",
            gap: 22,
            padding: 24,
            width: 160,
          }}
        >
          <Bar color={INK.strong} width={96} />
          <Bar width={80} />
          <Bar width={104} />
          <Bar width={72} />
        </div>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 16,
            padding: 24,
          }}
        >
          <Bar color={INK.line} height={14} width={180} />
          <Bar color={INK.line} width={240} />
          <Bar color={INK.line} width={200} />
        </div>
      </div>
    </div>
  );
}

const TABLE_ROWS = [
  [120, 72, 56],
  [96, 88, 40],
  [140, 56, 64],
  [104, 80, 48],
] as const;

function TableRow({
  cells,
  strong,
}: {
  readonly cells: readonly number[];
  readonly strong: boolean;
}): ReactElement {
  return (
    <div
      style={{
        alignItems: "center",
        borderTop: `2px solid ${INK.line}`,
        display: "flex",
        height: 48,
      }}
    >
      {cells.map((width, index) => (
        <div
          key={width}
          style={{ display: "flex", width: index === 0 ? 200 : 107 }}
        >
          <Bar color={strong ? INK.strong : INK.muted} width={width} />
        </div>
      ))}
    </div>
  );
}

function TableSketch(): ReactElement {
  return (
    <Frame gap={0}>
      <div style={{ alignItems: "center", display: "flex", height: 40 }}>
        {[64, 48, 40].map((width, index) => (
          <div
            key={width}
            style={{ display: "flex", width: index === 0 ? 200 : 107 }}
          >
            <Bar color={INK.line} height={8} width={width} />
          </div>
        ))}
      </div>
      {TABLE_ROWS.map((cells, index) => (
        <TableRow cells={cells} key={cells.join("-")} strong={index === 1} />
      ))}
    </Frame>
  );
}

function TextSketch(): ReactElement {
  return (
    <Frame gap={14}>
      <Bar color={INK.strong} height={26} width={330} />
      <Bar color={INK.strong} height={26} width={220} />
      <div style={{ display: "flex", height: 10 }} />
      {[400, 380, 410, 260].map((width) => (
        <Bar key={width} width={width} />
      ))}
    </Frame>
  );
}

const TIMELINE_STEPS = [
  { done: true, widths: [200, 300] },
  { done: true, widths: [260, 220] },
  { done: false, widths: [170, 320] },
] as const;

function TimelineSketch(): ReactElement {
  return (
    <Frame gap={0}>
      {TIMELINE_STEPS.map((step, index) => (
        <div
          key={step.widths.join("-")}
          style={{ display: "flex", gap: 24, height: 88 }}
        >
          <div
            style={{
              alignItems: "center",
              display: "flex",
              flexDirection: "column",
              width: 20,
            }}
          >
            <div
              style={{
                backgroundColor: step.done ? INK.strong : INK.background,
                border: `3px solid ${step.done ? INK.strong : INK.muted}`,
                borderRadius: 10,
                display: "flex",
                height: 20,
                width: 20,
              }}
            />
            {index < TIMELINE_STEPS.length - 1 ? (
              <div
                style={{
                  backgroundColor: INK.line,
                  display: "flex",
                  flexGrow: 1,
                  width: 2,
                }}
              />
            ) : undefined}
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <Bar
              color={step.done ? INK.strong : INK.muted}
              height={12}
              width={step.widths[0]}
            />
            <Bar color={INK.line} width={step.widths[1]} />
          </div>
        </div>
      ))}
    </Frame>
  );
}

const SKETCHES: Record<OgSketchKind, () => ReactElement> = {
  badge: BadgeSketch,
  button: ButtonSketch,
  card: CardSketch,
  chart: ChartSketch,
  chat: ChatSketch,
  dialog: DialogSketch,
  input: InputSketch,
  map: MapSketch,
  nav: NavSketch,
  table: TableSketch,
  text: TextSketch,
  timeline: TimelineSketch,
};

/**
 * The sketch for a component kind, sized to the card's picture box.
 *
 * @param props - the kind to draw
 * @returns the 478×328 sketch, empty for a kind it does not know
 * @example
 * <Sketch kind="table" />
 */
export function Sketch({
  kind,
}: {
  readonly kind: OgSketchKind;
}): ReactElement {
  if (!Object.hasOwn(SKETCHES, kind)) return <Frame>{undefined}</Frame>;
  const Drawing = SKETCHES[kind];
  return <Drawing />;
}
