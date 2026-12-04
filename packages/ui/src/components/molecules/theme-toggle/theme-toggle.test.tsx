import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";

import { stubMatchMedia } from "../../../__tests__/stub-match-media";
import { ThemeProvider } from "../../atoms/theme-provider/theme-provider";

import { ThemeToggle } from "./theme-toggle";

beforeEach(() => {
  stubMatchMedia();
});

const dict = {
  theme: {
    dark: "Dark",
    light: "Light",
    system: "System",
    toggle_theme: "Toggle theme",
  },
};

describe("ThemeToggle", () => {
  it("renders an accessible toggle button", () => {
    render(
      <ThemeProvider attribute="class">
        <ThemeToggle dict={dict} />
      </ThemeProvider>,
    );
    expect(screen.getByLabelText("Toggle theme")).toBeInTheDocument();
  });

  it("closes a hover-opened menu on Escape while the pointer stays (WCAG 1.4.13)", () => {
    render(
      <ThemeProvider attribute="class">
        <ThemeToggle dict={dict} />
      </ThemeProvider>,
    );
    const trigger = screen.getByLabelText("Toggle theme");
    fireEvent.mouseEnter(trigger);
    expect(screen.getByRole("menu")).toBeInTheDocument();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("uses the localized aria-label", () => {
    render(
      <ThemeProvider attribute="class">
        <ThemeToggle
          dict={{
            theme: {
              dark: "Sombre",
              light: "Clair",
              system: "Système",
              toggle_theme: "Changer le thème",
            },
          }}
        />
      </ThemeProvider>,
    );
    expect(screen.getByLabelText("Changer le thème")).toBeInTheDocument();
  });
});
