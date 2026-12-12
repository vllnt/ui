import { render, screen } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { Heading } from "./heading";

const steps = [undefined, 1, 2, 3, 4, 5, 6] as const;

// Tailwind scans this test when building the registry stylesheet.
const expectedScaleClasses = {
  1: "text-[length:var(--font-size-h1)] leading-[var(--line-height-h1)]",
  2: "text-[length:var(--font-size-h2)] leading-[var(--line-height-h2)]",
  3: "text-[length:var(--font-size-h3)] leading-[var(--line-height-h3)]",
  4: "text-[length:var(--font-size-h4)] leading-[var(--line-height-h4)]",
  5: "text-[length:var(--font-size-h5)] leading-[var(--line-height-h5)]",
  6: "text-[length:var(--font-size-h6)] leading-[var(--line-height-h6)]",
} as const;

describe("Heading", () => {
  it("defaults to an <h2>", () => {
    render(<Heading>Default</Heading>);
    expect(screen.getByRole("heading", { level: 2 })).toBeInTheDocument();
  });

  it("renders the given level with token classes, className, and a forwarded ref", () => {
    let node: HTMLHeadingElement | null = null;
    render(
      <Heading
        className="custom-class"
        level={1}
        ref={(element) => {
          node = element;
        }}
      >
        Token-driven
      </Heading>,
    );
    const heading = screen.getByRole("heading", { level: 1 });
    expect(heading).toHaveTextContent("Token-driven");
    expect(heading).toHaveClass("font-[family-name:var(--font-display)]");
    expect(heading).toHaveClass("[font-weight:var(--font-weight-heading)]");
    expect(heading).toHaveClass("custom-class");
    expect(node).toBeInstanceOf(HTMLHeadingElement);
  });

  it("decouples visual size from semantic level via `size`", () => {
    render(
      <Heading level={3} size={1}>
        Big h3
      </Heading>,
    );
    const heading = screen.getByRole("heading", { level: 3 });
    expect(heading).toHaveTextContent("Big h3");
    expect(heading).toHaveClass("text-[length:var(--font-size-h1)]");
  });

  it.each(steps.flatMap((level) => steps.map((size) => ({ level, size }))))(
    "preserves the HTML at level $level and size $size",
    ({ level, size }) => {
      const tag = `h${level ?? 2}`;
      const expectedClasses = [
        "font-[family-name:var(--font-display)]",
        "[font-weight:var(--font-weight-heading)]",
        "text-balance tracking-tight",
        expectedScaleClasses[size ?? level ?? 2],
        "text-muted-foreground custom-heading",
      ].join(" ");
      const output = renderToStaticMarkup(
        <Heading
          className="text-muted-foreground custom-heading"
          data-section="intro"
          id="intro"
          level={level}
          size={size}
        >
          <em>Introduction</em>
        </Heading>,
      );

      expect(output).toBe(
        `<${tag} class="${expectedClasses}" data-section="intro" id="intro"><em>Introduction</em></${tag}>`,
      );
    },
  );
});
