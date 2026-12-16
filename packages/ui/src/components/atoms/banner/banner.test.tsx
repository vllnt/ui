import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { Banner, BannerAction, bannerVariants } from "./banner";

const clickDismiss = () => {
  fireEvent.click(screen.getByRole("button", { name: "Dismiss" }));
};

const dismissAndRemount = (id: string, persistDismissal?: boolean) => {
  const banner = (
    <Banner dismissible id={id} persistDismissal={persistDismissal}>
      Banner text
    </Banner>
  );
  const { unmount } = render(banner);
  clickDismiss();
  unmount();
  render(banner);
};

describe("Banner", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    window.localStorage.clear();
  });

  it("renders children without a dismiss control by default", () => {
    render(<Banner>Trial expires soon</Banner>);
    expect(screen.getByText("Trial expires soon")).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it.each([
    ["info", "status"],
    ["neutral", "status"],
    ["success", "status"],
    ["warning", "alert"],
    ["destructive", "alert"],
  ] as const)("maps the %s variant to role=%s", (variant, role) => {
    render(<Banner variant={variant}>x</Banner>);
    expect(screen.getByRole(role)).toBeInTheDocument();
  });

  it.each(["success", "warning"] as const)(
    "draws the %s bar, text and icon from theme tokens",
    (variant) => {
      const { container } = render(<Banner variant={variant}>x</Banner>);
      const classes = container.firstElementChild?.className ?? "";
      expect(classes).toContain(`border-${variant}/40`);
      expect(classes).toContain(`bg-${variant}/10`);
      expect(classes).toContain(`[&_svg]:text-${variant}`);
      expect(container.firstElementChild).toHaveClass("text-foreground");
      expect(classes).not.toMatch(/(?:amber|emerald)-/);
    },
  );

  it("draws the neutral banner and icon from theme tokens", () => {
    const { container } = render(<Banner variant="neutral">x</Banner>);
    expect(container.firstElementChild).toHaveClass(
      "border-border",
      "bg-muted",
      "text-foreground",
      "[&_svg]:text-muted-foreground",
    );
  });

  it("is a full-width bar with a bottom edge by default", () => {
    const { container } = render(<Banner>x</Banner>);
    expect(container.firstElementChild).toHaveClass("w-full", "border-b");
    expect(container.firstElementChild).not.toHaveClass("rounded-lg");
    expect(bannerVariants()).toBe(bannerVariants({ layout: "bar" }));
  });

  it.each(["destructive", "info", "neutral", "success", "warning"] as const)(
    "draws a %s card as a rounded block with a border on every side",
    (variant) => {
      const { container } = render(
        <Banner layout="card" variant={variant}>
          x
        </Banner>,
      );
      expect(container.firstElementChild).toHaveClass("rounded-lg", "border");
      expect(container.firstElementChild).not.toHaveClass("border-b");
    },
  );

  it("keeps the role and the dismiss control in the card layout", () => {
    render(
      <Banner dismissible layout="card" variant="warning">
        x
      </Banner>,
    );
    expect(screen.getByRole("alert")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Dismiss" })).toBeInTheDocument();
  });

  it("honors a caller-provided role override", () => {
    render(
      <Banner role="region" variant="warning">
        x
      </Banner>,
    );
    expect(screen.getByRole("region")).toBeInTheDocument();
  });

  it("hides itself and invokes onDismiss when the dismiss control is clicked", () => {
    const onDismiss = vi.fn();
    render(
      <Banner dismissible onDismiss={onDismiss}>
        Hide me
      </Banner>,
    );
    clickDismiss();
    expect(screen.queryByText("Hide me")).not.toBeInTheDocument();
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it("persists dismissal to localStorage when configured", () => {
    dismissAndRemount("test-banner", true);
    expect(screen.queryByText("Banner text")).not.toBeInTheDocument();
  });

  it("does not persist when persistDismissal is omitted", () => {
    dismissAndRemount("ephemeral");
    expect(screen.getByText("Banner text")).toBeInTheDocument();
  });

  it("renders BannerAction as a button by default and forwards onClick", () => {
    const onClick = vi.fn();
    render(
      <Banner>
        x <BannerAction onClick={onClick}>Upgrade</BannerAction>
      </Banner>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Upgrade" }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("delegates BannerAction rendering with asChild", () => {
    render(
      <Banner>
        x
        <BannerAction asChild>
          <a href="/upgrade">Upgrade</a>
        </BannerAction>
      </Banner>,
    );
    expect(screen.getByRole("link", { name: "Upgrade" })).toHaveAttribute(
      "href",
      "/upgrade",
    );
  });
});
