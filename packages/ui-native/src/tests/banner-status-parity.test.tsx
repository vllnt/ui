import { screen } from "@testing-library/react-native";
import { darkTheme, lightTheme, type NativeTheme } from "@vllnt/ui-core";
import { AccessibilityInfo, View } from "react-native";

import { Icon } from "../components/atoms/icon/icon";
import {
  statusIcons,
  StatusIndicator,
  type StatusIndicatorTone,
} from "../components/atoms/status-indicator/status-indicator";
import {
  Banner,
  type BannerVariant,
} from "../components/molecules/banner/banner";

import {
  descendants,
  flushMicrotasks,
  renderThemed,
  styleOf,
  viewsWhere,
} from "./test-utils";

/*
 * The native twins of the web additions in #1317: a neutral Banner, a card
 * layout, and one glyph per status tone. The contrast cases measure the colors
 * a rendered component emits against the surface it sits on, in both generated
 * themes, the two the package ships, at the web bar: 3:1 for a glyph (WCAG
 * 1.4.11) and 4.5:1 for text (WCAG 1.4.3).
 */

const SCHEMES = ["light", "dark"] as const;
const THEMES: Readonly<Record<(typeof SCHEMES)[number], NativeTheme>> = {
  dark: darkTheme,
  light: lightTheme,
};
const TONES = ["danger", "info", "neutral", "success", "warning"] as const;
const PILLS = ["outline", "soft", "solid"] as const;
const BANNERS = [
  "destructive",
  "info",
  "neutral",
  "success",
  "warning",
] as const;
const LAYOUTS = ["bar", "card"] as const;
const GLYPH_RATIO = 3;
const TEXT_RATIO = 4.5;

/** What each tone draws inside its circle. */
const MARKS = {
  danger: "×",
  info: "i",
  neutral: "?",
  success: "✓",
  warning: "!",
} as const satisfies Record<StatusIndicatorTone, string>;

/** The glyph a Banner variant takes, as the docs pair them. */
const BANNER_TONES = {
  destructive: "danger",
  info: "info",
  neutral: "neutral",
  success: "success",
  warning: "warning",
} as const satisfies Record<BannerVariant, StatusIndicatorTone>;

function colorOf(value: unknown): string {
  if (typeof value !== "string") throw new Error("Expected a color string");
  return value;
}

function luminance(hex: string): number {
  const [red = 0, green = 0, blue = 0] = [1, 3, 5].map((offset) => {
    const channel = Number.parseInt(hex.slice(offset, offset + 2), 16) / 255;
    return channel <= 0.04045
      ? channel / 12.92
      : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrast(first: string, second: string): number {
  const [light, dark] = [luminance(first), luminance(second)].sort(
    (left, right) => right - left,
  );
  return ((light ?? 0) + 0.05) / ((dark ?? 0) + 0.05);
}

/** The colors of the glyph drawn for `tone`, which sits in a hidden slot. */
function glyphColor(tone: StatusIndicatorTone): string {
  return colorOf(
    styleOf(screen.getByText(MARKS[tone], { includeHiddenElements: true }))
      .color,
  );
}

function below(
  cases: readonly { name: string; ratio: number }[],
  minimum: number,
): string[] {
  return cases
    .filter(({ ratio }) => ratio < minimum)
    .map(({ name, ratio }) => `${name}: ${ratio.toFixed(2)}:1`);
}

let announceSpy: jest.SpyInstance;
beforeEach(() => {
  announceSpy = jest.spyOn(AccessibilityInfo, "announceForAccessibility");
  announceSpy.mockClear();
});
afterEach(() => {
  announceSpy.mockRestore();
});

describe("Banner neutral", () => {
  it("is silent and looks like info", async () => {
    renderThemed(
      <>
        <Banner testID="neutral" variant="neutral">
          Status unknown
        </Banner>
        <Banner testID="info" variant="info">
          Maintenance
        </Banner>
      </>,
    );
    await flushMicrotasks();
    const neutral = screen.getByTestId("neutral");
    expect(neutral).not.toHaveProp("accessibilityLiveRegion", "assertive");
    expect(neutral.props.accessibilityLiveRegion).toBeUndefined();
    expect(styleOf(neutral).backgroundColor).toBe(lightTheme.colors.muted);
    expect(styleOf(neutral)).toMatchObject({
      backgroundColor: styleOf(screen.getByTestId("info")).backgroundColor,
      borderColor: styleOf(screen.getByTestId("info")).borderColor,
    });
    expect(announceSpy).not.toHaveBeenCalled();
  });

  it.each([
    ["destructive", "assertive"],
    ["warning", "polite"],
    ["info", undefined],
    ["neutral", undefined],
    ["success", undefined],
  ] as const)("gives the %s variant live region %s", (variant, expected) => {
    renderThemed(
      <Banner testID="banner" variant={variant}>
        Message
      </Banner>,
    );
    expect(screen.getByTestId("banner").props.accessibilityLiveRegion).toBe(
      expected,
    );
  });

  it("keeps the icon slot, decorative, with a name that is its text alone", () => {
    renderThemed(
      <Banner icon={<Icon icon={statusIcons.neutral} />} variant="neutral">
        Status unknown
      </Banner>,
    );
    expect(screen.queryByText("?")).toBeNull();
    expect(
      screen.getByText("?", { includeHiddenElements: true }),
    ).toBeOnTheScreen();
    expect(screen.getByText("Status unknown")).toBeOnTheScreen();
  });
});

describe("Banner layout", () => {
  it("is a bar by default: ruled below, square", () => {
    renderThemed(<Banner testID="banner">Message</Banner>);
    const style = styleOf(screen.getByTestId("banner"));
    expect(style.borderBottomWidth).toBe(1);
    expect(style.borderWidth).toBeUndefined();
    expect(style.borderRadius).toBeUndefined();
  });

  it("is a card on request: bordered on every side, rounded by the theme", () => {
    renderThemed(
      <Banner layout="card" testID="banner">
        Message
      </Banner>,
    );
    const style = styleOf(screen.getByTestId("banner"));
    expect(style.borderWidth).toBe(1);
    expect(style.borderBottomWidth).toBeUndefined();
    expect(style.borderRadius).toBe(lightTheme.radius.lg);
  });

  it("reads the card radius from the theme in use", () => {
    renderThemed(
      <Banner layout="card" testID="banner">
        Message
      </Banner>,
      "dark",
    );
    expect(styleOf(screen.getByTestId("banner")).borderRadius).toBe(
      darkTheme.radius.lg,
    );
  });

  it("lets the caller's style win", () => {
    renderThemed(
      <Banner layout="card" style={{ borderRadius: 2 }} testID="banner">
        Message
      </Banner>,
    );
    expect(styleOf(screen.getByTestId("banner")).borderRadius).toBe(2);
  });

  it.each(LAYOUTS)(
    "draws every variant in a %s with its own surface",
    (layout) => {
      for (const variant of BANNERS) {
        const view = renderThemed(
          <Banner layout={layout} testID="banner" variant={variant}>
            Message
          </Banner>,
        );
        const style = styleOf(screen.getByTestId("banner"));
        expect(style.backgroundColor).toBe(
          variant === "destructive"
            ? lightTheme.colors.destructive
            : lightTheme.colors.muted,
        );
        view.unmount();
      }
    },
  );
});

describe("Banner icon slot", () => {
  it("draws a glyph in the destructive foreground on the filled surface", () => {
    renderThemed(
      <Banner icon={<Icon icon={statusIcons.danger} />} variant="destructive">
        Outage
      </Banner>,
    );
    expect(glyphColor("danger")).toBe(lightTheme.colors.destructiveForeground);
  });

  it("leaves a glyph in the page foreground on the other variants", () => {
    renderThemed(
      <Banner icon={<Icon icon={statusIcons.success} />} variant="success">
        Saved
      </Banner>,
    );
    expect(glyphColor("success")).toBe(lightTheme.colors.foreground);
  });
});

describe("statusIcons", () => {
  it("has one glyph per tone", () => {
    expect(Object.keys(statusIcons).sort()).toEqual([...TONES].sort());
  });

  it.each(TONES)(
    "draws the %s glyph in the color and size it is given",
    (tone) => {
      const Glyph = statusIcons[tone];
      renderThemed(
        <View testID="slot">
          <Glyph color="#123456" size={20} />
        </View>,
      );
      expect(styleOf(screen.getByText(MARKS[tone]))).toMatchObject({
        color: "#123456",
      });
      const circles = viewsWhere(
        screen.getByTestId("slot"),
        (style) => style.width === 20 && style.height === 20,
      );
      expect(circles).toHaveLength(1);
      expect(styleOf(circles[0])).toMatchObject({
        borderColor: "#123456",
        borderRadius: lightTheme.radius.full,
      });
    },
  );

  it("gives every tone its own mark, so a tone is not told by color alone", () => {
    expect(new Set(Object.values(MARKS)).size).toBe(TONES.length);
  });
});

describe("StatusIndicator showIcon", () => {
  function renderPill(tone: StatusIndicatorTone, props = {}) {
    renderThemed(
      <StatusIndicator label="State" testID="pill" tone={tone} {...props} />,
    );
  }

  it("draws the dot by default and no glyph", () => {
    renderPill("success");
    expect(
      viewsWhere(
        screen.getByTestId("pill"),
        (style) => style.width === 8 && style.height === 8,
      ),
    ).toHaveLength(1);
    for (const mark of Object.values(MARKS)) {
      expect(
        screen.queryByText(mark, { includeHiddenElements: true }),
      ).toBeNull();
    }
  });

  it.each(TONES)("draws the %s glyph in place of the dot", (tone) => {
    renderPill(tone, { showIcon: true });
    const pill = screen.getByTestId("pill");
    expect(
      screen.getByText(MARKS[tone], { includeHiddenElements: true }),
    ).toBeOnTheScreen();
    expect(
      viewsWhere(pill, (style) => style.width === 8 && style.height === 8),
    ).toHaveLength(0);
    expect(
      viewsWhere(pill, (style) => style.width === 14 && style.height === 14),
    ).toHaveLength(1);
  });

  it("sizes the glyph with the pill", () => {
    renderThemed(
      <>
        <StatusIndicator label="Small" showIcon size="sm" testID="sm" />
        <StatusIndicator label="Large" showIcon size="lg" testID="lg" />
      </>,
    );
    expect(
      viewsWhere(
        screen.getByTestId("sm"),
        (style) => style.width === 12 && style.height === 12,
      ),
    ).toHaveLength(1);
    expect(
      viewsWhere(
        screen.getByTestId("lg"),
        (style) => style.width === 16 && style.height === 16,
      ),
    ).toHaveLength(1);
  });

  it("still draws the glyph when the dot is off", () => {
    renderPill("warning", { showDot: false, showIcon: true });
    expect(
      screen.getByText(MARKS.warning, { includeHiddenElements: true }),
    ).toBeOnTheScreen();
  });

  it("draws no lead when the dot is off and there is no icon", () => {
    renderPill("warning", { showDot: false });
    const pill = screen.getByTestId("pill");
    expect(
      screen.queryByText(MARKS.warning, { includeHiddenElements: true }),
    ).toBeNull();
    // The pill itself is the one round view; a dot or a glyph would be a second.
    expect(
      viewsWhere(
        pill,
        (style) => style.borderRadius === lightTheme.radius.full,
      ),
    ).toHaveLength(1);
  });

  it("lets an icon you pass win over showIcon", () => {
    renderPill("success", {
      icon: <Icon icon={statusIcons.danger} />,
      showIcon: true,
    });
    expect(
      screen.getByText(MARKS.danger, { includeHiddenElements: true }),
    ).toBeOnTheScreen();
    expect(
      screen.queryByText(MARKS.success, { includeHiddenElements: true }),
    ).toBeNull();
  });

  it("keeps the mark decorative and the spoken label the same", () => {
    renderThemed(
      <>
        <StatusIndicator label="Operational" testID="plain" tone="success" />
        <StatusIndicator
          label="Operational"
          showIcon
          testID="glyph"
          tone="success"
        />
        <StatusIndicator
          icon={<Icon icon={statusIcons.success} />}
          label="Operational"
          testID="custom"
          tone="success"
        />
      </>,
    );
    for (const id of ["plain", "glyph", "custom"]) {
      expect(screen.getByTestId(id)).toHaveProp(
        "accessibilityLabel",
        "Operational, success",
      );
    }
    for (const id of ["glyph", "custom"]) {
      const hidden = descendants(screen.getByTestId(id)).filter(
        ({ props }) =>
          props.importantForAccessibility === "no-hide-descendants",
      );
      expect(hidden.length).toBeGreaterThan(0);
    }
    expect(screen.queryByText("✓")).toBeNull();
    expect(screen.getAllByLabelText("Operational, success")).toHaveLength(3);
  });

  it("keeps a caller's own label over the glyph", () => {
    renderPill("danger", {
      accessibilityLabel: "Build failed",
      showIcon: true,
    });
    expect(screen.getByLabelText("Build failed")).toBeOnTheScreen();
  });
});

describe.each(SCHEMES)("contrast in the %s theme", (scheme) => {
  const theme = THEMES[scheme];

  it("keeps the StatusIndicator glyph at 3:1 and its label at 4.5:1 on the pill", () => {
    const glyphs: { name: string; ratio: number }[] = [];
    const labels: { name: string; ratio: number }[] = [];
    for (const tone of TONES) {
      for (const variant of PILLS) {
        const view = renderThemed(
          <StatusIndicator
            label="State"
            showIcon
            testID="pill"
            tone={tone}
            variant={variant}
          />,
          scheme,
        );
        const surface = colorOf(
          styleOf(screen.getByTestId("pill")).backgroundColor,
        );
        const name = `${tone} ${variant}`;
        glyphs.push({ name, ratio: contrast(glyphColor(tone), surface) });
        labels.push({
          name,
          ratio: contrast(
            colorOf(styleOf(screen.getByText("State")).color),
            surface,
          ),
        });
        view.unmount();
      }
    }
    expect(glyphs).toHaveLength(TONES.length * PILLS.length);
    expect(below(glyphs, GLYPH_RATIO)).toEqual([]);
    expect(below(labels, TEXT_RATIO)).toEqual([]);
  });

  it("draws a custom icon in the pill's mark color, even on a solid pill", () => {
    const custom: { name: string; ratio: number }[] = [];
    for (const tone of TONES) {
      for (const variant of PILLS) {
        const view = renderThemed(
          <StatusIndicator
            icon={<Icon icon={statusIcons[tone]} />}
            label="State"
            testID="pill"
            tone={tone}
            variant={variant}
          />,
          scheme,
        );
        const surface = colorOf(
          styleOf(screen.getByTestId("pill")).backgroundColor,
        );
        custom.push({
          name: `${tone} ${variant}`,
          ratio: contrast(glyphColor(tone), surface),
        });
        view.unmount();
      }
    }
    expect(below(custom, GLYPH_RATIO)).toEqual([]);
  });

  it("keeps the Banner glyph at 3:1 and its text at 4.5:1 on the surface, in every variant and layout", () => {
    const glyphs: { name: string; ratio: number }[] = [];
    const texts: { name: string; ratio: number }[] = [];
    const dismiss: { name: string; ratio: number }[] = [];
    for (const variant of BANNERS) {
      for (const layout of LAYOUTS) {
        const tone = BANNER_TONES[variant];
        const name = `${variant} ${layout}`;
        const withIcon = renderThemed(
          <Banner
            icon={<Icon icon={statusIcons[tone]} />}
            layout={layout}
            testID="banner"
            variant={variant}
          >
            Message
          </Banner>,
          scheme,
        );
        const surface = colorOf(
          styleOf(screen.getByTestId("banner")).backgroundColor,
        );
        glyphs.push({ name, ratio: contrast(glyphColor(tone), surface) });
        texts.push({
          name,
          ratio: contrast(
            colorOf(styleOf(screen.getByText("Message")).color),
            surface,
          ),
        });
        withIcon.unmount();
        const withDismiss = renderThemed(
          <Banner dismissible layout={layout} testID="banner" variant={variant}>
            Message
          </Banner>,
          scheme,
        );
        dismiss.push({
          name,
          ratio: contrast(
            colorOf(styleOf(screen.getByText("×")).color),
            surface,
          ),
        });
        withDismiss.unmount();
      }
    }
    expect(glyphs).toHaveLength(BANNERS.length * LAYOUTS.length);
    expect(below(glyphs, GLYPH_RATIO)).toEqual([]);
    expect(below(texts, TEXT_RATIO)).toEqual([]);
    expect(below(dismiss, TEXT_RATIO)).toEqual([]);
  });

  it("measures against the theme it renders in", () => {
    renderThemed(<Banner testID="banner">Message</Banner>, scheme);
    expect(styleOf(screen.getByTestId("banner")).backgroundColor).toBe(
      theme.colors.muted,
    );
  });
});
