import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { RightDock } from "./right-dock";

describe("RightDock", () => {
  it("renders children inside an aside landmark", () => {
    const { container } = render(
      <RightDock>
        <span>panel</span>
      </RightDock>,
    );
    expect(screen.getByText("panel")).toBeInTheDocument();
    expect(container.querySelector("aside")).toBeInTheDocument();
  });

  it("renders the optional title and footer slots", () => {
    render(
      <RightDock footer={<span>footer-bar</span>} title="Inspector">
        body
      </RightDock>,
    );
    expect(screen.getByText("Inspector")).toBeInTheDocument();
    expect(screen.getByText("footer-bar")).toBeInTheDocument();
  });

  it("renders the optional header slot", () => {
    render(
      <RightDock header={<span>actions</span>} title="Inspector">
        body
      </RightDock>,
    );
    expect(screen.getByText("actions")).toBeInTheDocument();
  });

  it("makes the scroll area a focusable, named region for keyboard users", () => {
    render(
      <RightDock>
        <p>static notes</p>
      </RightDock>,
    );
    const region = screen.getByRole("region", { name: "Panel content" });
    expect(region).toHaveAttribute("tabindex", "0");
    expect(region).toContainElement(screen.getByText("static notes"));
  });

  it("names the region with a custom label", () => {
    render(
      <RightDock labels={{ region: "Contenu du panneau" }}>body</RightDock>,
    );
    expect(
      screen.getByRole("region", { name: "Contenu du panneau" }),
    ).toHaveAttribute("tabindex", "0");
  });
});
