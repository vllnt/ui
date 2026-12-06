import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Step, StepByStep } from "./step-by-step";

/** Any opacity utility, bare or behind variants such as `dark:` or `aria-[pressed]:`. */
function hasOpacityClass(className: string): boolean {
  return /(^|[\s:!])opacity-/.test(className);
}

function renderSteps(interactive = false) {
  return render(
    <StepByStep interactive={interactive} title="Setup guide">
      <Step title="Install">
        <p>Install dependencies.</p>
      </Step>
      <Step title="Build">
        <p>Build the package.</p>
      </Step>
    </StepByStep>,
  );
}

describe("StepByStep", () => {
  it("renders non-interactive numbered steps", () => {
    renderSteps();
    expect(
      screen.getByRole("heading", { name: "Setup guide" }),
    ).toBeInTheDocument();
    expect(screen.getByText("1")).toBeInTheDocument();
    expect(screen.getByText("2")).toBeInTheDocument();
    expect(screen.getByText("Install")).toBeInTheDocument();
    expect(screen.getByText("Build the package.")).toBeInTheDocument();
  });

  it.each([false, true])(
    "skips empty, boolean and text children (interactive: %s)",
    (interactive) => {
      const hasFooter = false;
      render(
        <StepByStep interactive={interactive} title="Setup guide">
          {"\n  "}
          <Step title="Install">
            <p>Install dependencies.</p>
          </Step>
          {null}
          {hasFooter && (
            <Step title="Footer">
              <p>Never rendered.</p>
            </Step>
          )}
          {"   "}
          <Step title="Build">
            <p>Build the package.</p>
          </Step>
        </StepByStep>,
      );
      expect(screen.getAllByRole("heading", { level: 4 })).toHaveLength(2);
      expect(screen.getByText("Install")).toBeInTheDocument();
      expect(screen.getByText("Build")).toBeInTheDocument();
      expect(screen.getByText("1")).toBeInTheDocument();
      expect(screen.getByText("2")).toBeInTheDocument();
      expect(screen.queryByText("3")).not.toBeInTheDocument();
      if (interactive) {
        expect(screen.getByText("0/2 completed")).toBeInTheDocument();
      }
    },
  );

  it("tracks completed steps in interactive mode", () => {
    renderSteps(true);
    expect(screen.getByText("0/2 completed")).toBeInTheDocument();
    const firstStepButton = screen.getByRole("button", {
      name: "Step 1, Install",
    });
    fireEvent.click(firstStepButton);
    expect(screen.getByText("1/2 completed")).toBeInTheDocument();
    expect(screen.getByText("Install")).toHaveClass("line-through");
    fireEvent.click(firstStepButton);
    expect(screen.getByText("0/2 completed")).toBeInTheDocument();
    expect(screen.getByText("Install")).not.toHaveClass("line-through");
  });

  it("names every step button by number and title, state via aria-pressed", () => {
    renderSteps(true);
    const install = screen.getByRole("button", { name: "Step 1, Install" });
    const build = screen.getByRole("button", { name: "Step 2, Build" });
    expect(install).toHaveAttribute("aria-pressed", "false");
    expect(build).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(install);
    expect(install).toHaveAccessibleName("Step 1, Install");
    expect(install).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { pressed: true })).toBe(install);
    expect(build).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(install);
    expect(install).toHaveAttribute("aria-pressed", "false");
  });

  it("uses custom labels for every step button and the counter", () => {
    render(
      <StepByStep
        interactive
        labels={{
          completed: ", terminée",
          progress: (completed, total) => `${completed} sur ${total} terminées`,
          toggleStep: (title, stepNumber) => `Étape ${stepNumber} : ${title}`,
        }}
        title="Guide"
      >
        <Step title="Installer">
          <p>Installer les dépendances.</p>
        </Step>
        <Step title="Construire">
          <p>Construire le paquet.</p>
        </Step>
      </StepByStep>,
    );
    expect(screen.getByText("0 sur 2 terminées")).toBeInTheDocument();
    const first = screen.getByRole("button", { name: "Étape 1 : Installer" });
    expect(
      screen.getByRole("button", { name: "Étape 2 : Construire" }),
    ).toBeInTheDocument();
    fireEvent.click(first);
    expect(screen.getByText("1 sur 2 terminées")).toBeInTheDocument();
    expect(first).toHaveAccessibleName("Étape 1 : Installer");
    expect(
      screen.getByRole("heading", { level: 4, name: "Installer, terminée" }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/completed/)).not.toBeInTheDocument();
  });

  it("keeps defaults for labels the caller leaves out", () => {
    render(
      <StepByStep
        interactive
        labels={{
          progress: undefined,
          toggleStep: (title) => `Toggle ${title}`,
        }}
        title="Setup guide"
      >
        <Step title="Install">
          <p>Install dependencies.</p>
        </Step>
      </StepByStep>,
    );
    expect(screen.getByText("0/1 completed")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Toggle Install" }),
    ).toBeInTheDocument();
  });

  it("tells screen readers a step heading is completed", () => {
    renderSteps(true);
    const install = screen.getByRole("heading", { level: 4, name: "Install" });
    fireEvent.click(screen.getByRole("button", { name: "Step 1, Install" }));
    expect(install).toHaveAccessibleName("Install, completed");
    expect(
      screen.getByRole("heading", { level: 4, name: "Build" }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Step 1, Install" }));
    expect(install).toHaveAccessibleName("Install");
  });

  it("announces progress through a polite live region", () => {
    renderSteps(true);
    const counter = screen.getByRole("status");
    expect(counter).toHaveTextContent("0/2 completed");
    fireEvent.click(screen.getByRole("button", { name: "Step 2, Build" }));
    expect(screen.getByRole("status")).toBe(counter);
    expect(counter).toHaveTextContent("1/2 completed");
  });

  it.each([false, true])(
    "renders the title with the as element (interactive: %s)",
    (interactive) => {
      render(
        <StepByStep as="h2" interactive={interactive} title="Setup guide">
          <Step title="Install">
            <p>Install dependencies.</p>
          </Step>
        </StepByStep>,
      );
      expect(
        screen.getByRole("heading", { level: 2, name: "Setup guide" }),
      ).toBeInTheDocument();
      expect(
        screen.queryByRole("heading", { level: 3 }),
      ).not.toBeInTheDocument();
    },
  );

  it.each([
    ["opacity-60", true],
    ["dark:opacity-60", true],
    ["aria-[pressed]:opacity-60", true],
    ["group-hover:opacity-50 text-sm", true],
    ["!opacity-60", true],
    ["opacity-[.6]", true],
    ["text-muted-foreground line-through", false],
    ["bg-opacity-50", false],
  ])("opacity guard on %j matches: %s", (className, matches) => {
    expect(hasOpacityClass(className)).toBe(matches);
  });

  it("keeps completed step text at full opacity", () => {
    const { container } = renderSteps(true);
    fireEvent.click(screen.getByRole("button", { name: "Step 1, Install" }));
    const title = screen.getByText("Install");
    expect(title).toHaveClass("line-through");
    const content = title.parentElement;
    if (!content) throw new Error("step title has no content wrapper");
    const textAndAncestorClasses = [...container.querySelectorAll("*")]
      .filter((element) => element.contains(title) || content.contains(element))
      .map((element) => element.getAttribute("class") ?? "");
    expect(
      textAndAncestorClasses.filter((name) => hasOpacityClass(name)),
    ).toEqual([]);
  });
});
