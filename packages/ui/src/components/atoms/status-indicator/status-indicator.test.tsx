import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { StatusIndicator } from "./status-indicator";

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
