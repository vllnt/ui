import { createRef } from "react";

import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Callout, type CalloutVariant } from "./callout";

const rootClasses = "my-6 rounded-lg border-l-4 p-4";
const legacyVariants: [CalloutVariant, string, string][] = [
  ["danger", "Danger", "red"],
  ["info", "Info", "blue"],
  ["note", "Note", "gray"],
  ["success", "Success", "green"],
  ["tip", "Tip", "amber"],
  ["warning", "Warning", "orange"],
];

describe("Callout", () => {
  it("renders a visible alert with the default variant and a merged className", () => {
    const ref = createRef<HTMLDivElement>();
    render(
      <Callout className="custom-class" ref={ref}>
        Test
      </Callout>,
    );
    const root = screen.getByRole("alert");

    expect(root).toBeVisible();
    expect(ref.current).toBe(root);
    expect(root).toHaveClass("custom-class", "border-blue-500/50");
    expect(within(root).getByText("Info")).toBeVisible();
  });

  it.each(legacyVariants)(
    "preserves the %s variant's alert role, classes and default title",
    (variant, title, color) => {
      render(<Callout variant={variant}>Test</Callout>);
      const root = screen.getByRole("alert");
      const colors = `border-${color}-500/50 bg-${color}-500/10 text-${color}-700 dark:text-${color}-300`;

      expect(root).toHaveClass(`${rootClasses} ${colors}`, { exact: true });
      expect(within(root).getByText(title, { selector: "p" })).toHaveClass(
        "font-semibold mb-1",
        { exact: true },
      );
      expect(within(root).getByText("Test")).toHaveClass(
        "text-sm [&>p]:mb-0 [&>p:last-child]:mb-0",
        { exact: true },
      );
    },
  );

  it("keeps the shorthand string title and icon layout", () => {
    const { rerender } = render(
      <Callout
        icon={<span>Icon</span>}
        title="Before you upgrade"
        variant="warning"
      >
        <p>Back up your data.</p>
      </Callout>,
    );

    expect(
      screen.getByText("Before you upgrade", { selector: "p" }),
    ).toHaveClass("font-semibold mb-1");
    expect(screen.getByText("Icon").parentElement).toHaveClass(
      "size-5 flex-shrink-0 mt-0.5",
    );
    expect(screen.queryByText("Warning")).not.toBeInTheDocument();

    rerender(
      <Callout title="" variant="warning">
        Test
      </Callout>,
    );
    expect(screen.getByRole("alert").querySelector("p")).toBeNull();
  });

  it("renders the neutral variant as a note with semantic color tokens", () => {
    render(<Callout variant="neutral">Test</Callout>);
    const root = screen.getByRole("note");

    expect(root.tagName).toBe("DIV");
    expect(root).toHaveClass(`${rootClasses} border-border text-foreground`, {
      exact: true,
    });
    expect(root).toHaveTextContent(/^Test$/);
  });

  it("renders custom header and body as siblings without shorthand typography", () => {
    render(
      <Callout
        header={
          <h2>
            <em>Release</em> checklist
          </h2>
        }
        title="Shorthand"
        variant="neutral"
      >
        <ul>
          <li>Back up your data.</li>
        </ul>
      </Callout>,
    );
    const root = screen.getByRole("note");
    const header = within(root).getByRole("heading", {
      level: 2,
      name: "Release checklist",
    });
    const body = within(root).getByRole("list");

    expect(header.querySelector("em")).toHaveTextContent("Release");
    expect(header.nextElementSibling).toBe(body);
    expect(body).toHaveTextContent("Back up your data.");
    expect(
      header.parentElement?.closest(".font-semibold, .text-sm"),
    ).toBeNull();
    expect(within(root).queryByText("Shorthand")).not.toBeInTheDocument();
  });

  it("accepts a null header for a custom body alone on a legacy variant", () => {
    render(
      <Callout header={null}>
        <p>Custom body</p>
      </Callout>,
    );
    const root = screen.getByRole("alert");

    expect(
      within(root).getByText("Custom body").closest(".text-sm"),
    ).toBeNull();
    expect(within(root).queryByText("Info")).not.toBeInTheDocument();
  });
});
