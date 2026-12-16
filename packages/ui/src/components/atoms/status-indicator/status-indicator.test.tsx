import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { statusIcons, StatusIndicator } from "./status-indicator";

const ALL_TONES = ["danger", "info", "neutral", "success", "warning"] as const;

/** The markup of a tone's glyph, without its class list. */
function glyphMarkup(tone: (typeof ALL_TONES)[number]): string {
  const Glyph = statusIcons[tone];
  return render(<Glyph />).container.querySelector("svg")?.innerHTML ?? "";
}

describe("StatusIndicator", () => {
  it("renders the provided label", () => {
    render(<StatusIndicator>Healthy</StatusIndicator>);
    expect(screen.getByText("Healthy")).toBeVisible();
  });

  it("renders a dot by default", () => {
    const { container } = render(<StatusIndicator>Synced</StatusIndicator>);
    expect(container.querySelector("span span")).not.toBeNull();
  });

  it("can hide the dot", () => {
    const { container } = render(
      <StatusIndicator showDot={false}>Offline</StatusIndicator>,
    );
    expect(container.querySelector("span span")).toBeNull();
  });

  it("applies custom class names", () => {
    render(<StatusIndicator className="custom-class">Active</StatusIndicator>);
    expect(screen.getByText("Active")).toHaveClass("custom-class");
  });

  it("replaces the dot with the icon when one is given", () => {
    const { container } = render(
      <StatusIndicator icon={<svg data-testid="mark" />} tone="warning">
        Degraded
      </StatusIndicator>,
    );
    const mark = screen.getByTestId("mark");
    expect(mark.parentElement).toHaveAttribute("aria-hidden", "true");
    expect(mark.parentElement).toHaveClass("text-warning");
    expect(container.querySelector(".bg-warning")).toBeNull();
    expect(container.querySelectorAll("span > span")).toHaveLength(1);
  });

  it("tints the pill by tone, keeps the label in foreground and puts the tone on the icon", () => {
    render(
      <StatusIndicator
        icon={<svg data-testid="mark" />}
        tone="danger"
        variant="outline"
      >
        Outage
      </StatusIndicator>,
    );
    const pill = screen.getByText("Outage");
    expect(pill).toHaveClass("border-destructive/40", "text-foreground");
    expect(pill.className).not.toMatch(/\btext-destructive\b/);
    expect(screen.getByTestId("mark").parentElement).toHaveClass(
      "text-destructive",
    );
  });

  it.each([
    ["outline", ["border-success/40", "text-foreground"]],
    ["soft", ["bg-success/10", "text-foreground"]],
    ["solid", ["bg-success", "text-success-foreground"]],
  ] as const)(
    "keeps the %s pill's tone tint when an icon is given",
    (variant, classes) => {
      render(
        <StatusIndicator icon={<svg />} tone="success" variant={variant}>
          Operational
        </StatusIndicator>,
      );
      expect(screen.getByText("Operational")).toHaveClass(...classes);
    },
  );

  it("draws the icon in the label colour on a solid pill", () => {
    render(
      <StatusIndicator
        icon={<svg data-testid="mark" />}
        tone="warning"
        variant="solid"
      >
        Degraded
      </StatusIndicator>,
    );
    const icon = screen.getByTestId("mark").parentElement;
    expect(icon).toHaveClass("text-current");
    expect(icon).not.toHaveClass("text-warning");
  });

  it("still tints the pill by tone without an icon", () => {
    render(
      <StatusIndicator tone="danger" variant="outline">
        Outage
      </StatusIndicator>,
    );
    expect(screen.getByText("Outage")).toHaveClass("text-destructive");
  });

  it.each([
    ["danger", "text-destructive"],
    ["info", "text-info"],
    ["neutral", "text-muted-foreground"],
    ["success", "text-success"],
    ["warning", "text-warning"],
  ] as const)("colours a %s icon with %s", (tone, colour) => {
    render(
      <StatusIndicator icon={<svg data-testid="mark" />} tone={tone}>
        State
      </StatusIndicator>,
    );
    expect(screen.getByTestId("mark").parentElement).toHaveClass(colour);
  });

  it("shows the icon even when showDot is false", () => {
    render(
      <StatusIndicator icon={<svg data-testid="mark" />} showDot={false}>
        State
      </StatusIndicator>,
    );
    expect(screen.getByTestId("mark")).toBeInTheDocument();
  });

  it("pulses the icon and stops under reduced motion", () => {
    render(
      <StatusIndicator icon={<svg data-testid="mark" />} pulse>
        Live
      </StatusIndicator>,
    );
    expect(screen.getByTestId("mark").parentElement).toHaveClass(
      "animate-pulse",
      "motion-reduce:animate-none",
    );
  });

  it.each(ALL_TONES)(
    "draws the %s glyph from statusIcons in place of the dot when showIcon is set",
    (tone) => {
      const { container } = render(
        <StatusIndicator showIcon tone={tone}>
          State
        </StatusIndicator>,
      );
      const svg = container.querySelector("svg");
      expect(svg?.innerHTML).toBe(glyphMarkup(tone));
      expect(svg?.parentElement).toHaveAttribute("aria-hidden", "true");
      expect(svg?.parentElement).toHaveClass("size-3.5");
      expect(container.querySelectorAll("span > span")).toHaveLength(1);
    },
  );

  it("gives each tone its own glyph, so a state is not carried by colour alone", () => {
    const markup = ALL_TONES.map((tone) => glyphMarkup(tone));
    expect(new Set(markup).size).toBe(ALL_TONES.length);
    expect(markup).not.toContain("");
  });

  it("draws the neutral glyph when no tone is given", () => {
    const { container } = render(
      <StatusIndicator showIcon>State</StatusIndicator>,
    );
    expect(container.querySelector("svg")?.innerHTML).toBe(
      glyphMarkup("neutral"),
    );
  });

  it("draws no glyph unless showIcon is set", () => {
    const { container } = render(
      <StatusIndicator tone="danger">Down</StatusIndicator>,
    );
    expect(container.querySelector("svg")).toBeNull();
  });

  it("lets an explicit icon win over showIcon", () => {
    const { container } = render(
      <StatusIndicator icon={<svg data-testid="mark" />} showIcon tone="danger">
        Down
      </StatusIndicator>,
    );
    expect(screen.getByTestId("mark")).toBeInTheDocument();
    expect(container.querySelectorAll("svg")).toHaveLength(1);
  });

  it("keeps the glyph when showDot is false and the label in foreground", () => {
    const { container } = render(
      <StatusIndicator showDot={false} showIcon tone="warning">
        Degraded
      </StatusIndicator>,
    );
    expect(container.querySelector("svg")).not.toBeNull();
    expect(screen.getByText("Degraded")).toHaveClass("text-foreground");
  });

  it("draws the glyph in the label colour on a solid pill", () => {
    const { container } = render(
      <StatusIndicator showIcon tone="success" variant="solid">
        Operational
      </StatusIndicator>,
    );
    expect(container.querySelector("svg")?.parentElement).toHaveClass(
      "text-current",
    );
  });

  it("keeps the dot when no icon is given", () => {
    const { container } = render(
      <StatusIndicator tone="success">Synced</StatusIndicator>,
    );
    expect(container.querySelector(".bg-success")).not.toBeNull();
  });

  const TOKEN = {
    danger: "destructive",
    info: "info",
    success: "success",
    warning: "warning",
  } as const;
  const CLASSES = {
    outline: (token: string) => [`border-${token}/40`, `text-${token}`],
    soft: (token: string) => [`bg-${token}/10`, `text-${token}`],
    solid: (token: string) => [`bg-${token}`, `text-${token}-foreground`],
  } as const;
  const PALETTE = /\b(?:emerald|amber|red|sky|white)\b|-\d{2,3}\b/;
  const TONES = ["danger", "info", "success", "warning"] as const;
  const VARIANTS = ["outline", "soft", "solid"] as const;
  const CASES = TONES.flatMap((tone) =>
    VARIANTS.map((variant) => [tone, variant] as const),
  );

  it.each(CASES)(
    "draws the %s %s pill and its dot from theme tokens",
    (tone, variant) => {
      const token = TOKEN[tone];
      const { container } = render(
        <StatusIndicator tone={tone} variant={variant}>
          State
        </StatusIndicator>,
      );
      const pill = screen.getByText("State");
      expect(pill).toHaveClass(...CLASSES[variant](token));
      expect(
        pill.querySelector(
          variant === "solid" ? ".bg-current" : `.bg-${token}`,
        ),
      ).not.toBeNull();
      const classes = [...container.querySelectorAll("span")].map(
        (node) => node.className,
      );
      expect(classes.filter((name) => PALETTE.test(name))).toEqual([]);
    },
  );

  it.each(["danger", "info", "neutral", "success", "warning"] as const)(
    "draws the %s dot on a solid pill in the pill's text colour",
    (tone) => {
      const { container } = render(
        <StatusIndicator tone={tone} variant="solid">
          State
        </StatusIndicator>,
      );
      const dot = container.querySelector('span[aria-hidden="true"]');
      expect(dot).toHaveClass("bg-current");
      expect(dot?.className).not.toMatch(/\bbg-(?!current)/);
    },
  );
});
