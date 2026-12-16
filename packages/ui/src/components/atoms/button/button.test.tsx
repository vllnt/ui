import { fireEvent, render, screen } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { FOCUS_RING } from "../../../lib/focus-ring";
import { HIT_AREA } from "../../../lib/hit-area";

import { Button, buttonVariants } from "./button";

const sizes = {
  default: "h-10 px-4 py-2",
  icon: "size-10",
  "icon-lg": "size-11",
  lg: "h-11 rounded-md px-8",
  sm: "h-9 rounded-md px-3",
};

const variants = {
  default: "bg-primary text-primary-foreground hover:bg-primary/90",
  destructive:
    "bg-destructive text-destructive-foreground hover:bg-destructive/90",
  ghost: "hover:bg-accent hover:text-accent-foreground",
  link: "text-primary underline-offset-4 hover:underline",
  outline:
    "border border-input bg-background hover:bg-accent hover:text-accent-foreground",
  secondary: "bg-secondary text-secondary-foreground hover:bg-secondary/80",
  unstyled: "",
};

const variantValues = [
  undefined,
  "default",
  "destructive",
  "ghost",
  "link",
  "outline",
  "secondary",
  "unstyled",
] as const;
const sizeValues = [
  undefined,
  "default",
  "icon",
  "icon-lg",
  "lg",
  "sm",
] as const;
const parityCases = variantValues.flatMap((variant) =>
  sizeValues.flatMap((size) =>
    [undefined, false, true].map((disabled) => ({ disabled, size, variant })),
  ),
);

const expectedBase = [
  "relative ui-hit-area inline-flex items-center justify-center gap-2 whitespace-nowrap text-sm font-medium transition-colors",
  "ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
  "disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
] as const;

const htmlClasses = (classes: readonly string[]) =>
  classes.join(" ").replaceAll("&", "&amp;");

describe("Button", () => {
  it.each(parityCases)(
    "preserves the HTML for variant $variant, size $size and disabled $disabled",
    ({ disabled, size, variant }) => {
      const selectedSize = size ?? "default";
      const [layout, ...interaction] = expectedBase;
      const expectedClasses = [
        selectedSize === "lg" || selectedSize === "sm"
          ? layout
          : layout.replace("whitespace-nowrap", "whitespace-nowrap rounded-md"),
        ...interaction,
        sizes[selectedSize],
        variants[variant ?? "default"],
      ];
      const classAttribute =
        variant === "unstyled"
          ? ""
          : ` class="${htmlClasses(expectedClasses)}"`;
      const disabledAttribute = disabled ? ' disabled=""' : "";

      const output = renderToStaticMarkup(
        <Button disabled={disabled} size={size} variant={variant}>
          <span>Save changes</span>
        </Button>,
      );
      expect(output).toBe(
        `<button${classAttribute}${disabledAttribute}><span>Save changes</span></button>`,
      );
    },
  );

  it("keeps caller class precedence and forwards native form attributes byte for byte", () => {
    const expectedClasses = htmlClasses([
      ...expectedBase,
      "h-11 rounded-md hover:bg-primary/90 bg-secondary text-secondary-foreground px-2",
    ]);

    const output = renderToStaticMarkup(
      <Button
        className="bg-secondary text-secondary-foreground px-2"
        form="settings"
        name="action"
        size="lg"
        type="submit"
        value="save"
      >
        Save changes
      </Button>,
    );
    expect(output).toBe(
      `<button class="${expectedClasses}" form="settings" type="submit" value="save" name="action">Save changes</button>`,
    );
  });

  it("keeps the asChild anchor and its content byte for byte", () => {
    const expectedClasses = htmlClasses([
      ...expectedBase,
      "h-11 rounded-md text-primary underline-offset-4 hover:underline px-2 font-semibold",
    ]);

    const output = renderToStaticMarkup(
      <Button asChild className="px-2" id="parent" size="lg" variant="link">
        <a className="font-semibold" href="/settings" id="child">
          <span>Settings</span>
        </a>
      </Button>,
    );
    expect(output).toBe(
      `<a class="${expectedClasses}" href="/settings" id="child"><span>Settings</span></a>`,
    );
  });

  it("renders a visible button that merges className and forwards ref", () => {
    const ref = { current: null };
    render(
      <Button className="custom-class" ref={ref}>
        Test
      </Button>,
    );
    expect(screen.getByRole("button")).toBeVisible();
    expect(screen.getByRole("button")).toHaveClass("custom-class");
    expect(ref.current).toBeInstanceOf(HTMLElement);
  });

  it.each([
    ...(["default", "icon", "icon-lg", "lg", "sm"] as const).map((size) => ({
      size,
    })),
    ...(
      [
        "default",
        "destructive",
        "ghost",
        "link",
        "outline",
        "secondary",
      ] as const
    ).map((variant) => ({ variant })),
  ])("renders %o", (props) => {
    render(<Button {...props}>Test</Button>);
    expect(screen.getByRole("button")).toBeInTheDocument();
  });

  it("sizes icon as 40 px and icon-lg as a 44 px square", () => {
    const { rerender } = render(<Button size="icon">I</Button>);
    expect(screen.getByRole("button")).toHaveClass("size-10");
    rerender(<Button size="icon-lg">I</Button>);
    expect(screen.getByRole("button")).toHaveClass("size-11");
    expect(buttonVariants({ size: "icon-lg" })).toContain("size-11");
  });

  it("uses the shared focus ring in the styled class list", () => {
    expect(buttonVariants()).toBe(
      [
        HIT_AREA,
        "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-colors",
        FOCUS_RING,
        "disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 h-10 px-4 py-2 bg-primary text-primary-foreground hover:bg-primary/90",
      ].join(" "),
    );
    expect(
      buttonVariants({ className: "x", size: "sm", variant: "ghost" }),
    ).toBe(
      [
        HIT_AREA,
        "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-colors",
        FOCUS_RING,
        "disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 h-9 rounded-md px-3 hover:bg-accent hover:text-accent-foreground x",
      ].join(" "),
    );
    expect(buttonVariants({ class: "y", variant: "outline" })).toMatch(/ y$/);
    // Untyped callers may pass null, which cva accepted.
    expect(Reflect.apply(buttonVariants, undefined, [null])).toBe(
      buttonVariants(),
    );
  });

  describe('variant="unstyled"', () => {
    it("renders only the caller's classes, whatever the size", () => {
      render(
        <Button className="game-key p-2" size="lg" variant="unstyled">
          A
        </Button>,
      );
      expect(screen.getByRole("button").className).toBe("game-key p-2");
    });

    it("renders no class attribute without a className", () => {
      render(<Button variant="unstyled">A</Button>);
      expect(screen.getByRole("button")).not.toHaveAttribute("class");
    });

    it("keeps the button behaviour: ref, attributes, disabled and asChild", () => {
      const ref = { current: null };
      const onClick = vi.fn();
      const { rerender } = render(
        <Button
          aria-label="Play"
          onClick={onClick}
          ref={ref}
          type="submit"
          variant="unstyled"
        >
          A
        </Button>,
      );
      const button = screen.getByRole("button", { name: "Play" });
      expect(ref.current).toBe(button);
      expect(button).toHaveAttribute("type", "submit");
      fireEvent.click(button);
      expect(onClick).toHaveBeenCalledTimes(1);

      rerender(
        <Button disabled onClick={onClick} variant="unstyled">
          A
        </Button>,
      );
      fireEvent.click(screen.getByRole("button"));
      expect(screen.getByRole("button")).toBeDisabled();
      expect(onClick).toHaveBeenCalledTimes(1);

      rerender(
        <Button asChild className="nav" variant="unstyled">
          <a href="/play">Play</a>
        </Button>,
      );
      expect(screen.getByRole("link", { name: "Play" }).className).toBe("nav");
    });

    it("gives buttonVariants no classes of its own", () => {
      expect(buttonVariants({ variant: "unstyled" })).toBe("");
      expect(
        buttonVariants({ className: "a", size: "icon", variant: "unstyled" }),
      ).toBe("a");
    });
  });
});
