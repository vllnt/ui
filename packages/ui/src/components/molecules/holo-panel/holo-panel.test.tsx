import { createRef } from "react";

import { render, screen, within } from "@testing-library/react";
import type { AgentUiProblem } from "@vllnt/ui-core/agent";
import type { SceneDepth } from "@vllnt/ui-core/scene";
import { afterEach, describe, expect, expectTypeOf, it, vi } from "vitest";

import {
  HOLO_MAX_GLASS_LAYERS,
  type HoloDepth,
  HoloPanel,
  type HoloProblem,
} from "./holo-panel";

afterEach(() => {
  vi.restoreAllMocks();
});

function nested(levels: number, material?: "glass" | "solid") {
  return Array.from({ length: levels }).reduceRight<React.ReactNode>(
    (inner, _, index) => (
      <HoloPanel material={material} title={`Level ${index + 1}`}>
        {inner}
      </HoloPanel>
    ),
    "leaf",
  );
}

function panels(): HTMLElement[] {
  return screen.getAllByRole("region");
}

describe("HoloPanel contract with ui-core", () => {
  it("takes the depth roles and the problem shape of ui-core", () => {
    expectTypeOf<HoloDepth>().toEqualTypeOf<SceneDepth>();
    expectTypeOf<HoloProblem>().toEqualTypeOf<AgentUiProblem>();
  });

  it("caps glass at three layers", () => {
    expect(HOLO_MAX_GLASS_LAYERS).toBe(3);
  });
});

describe("HoloPanel structure", () => {
  it("is a region named by its heading, at level 2 by default", () => {
    render(<HoloPanel title="Forecast">body</HoloPanel>);

    const region = screen.getByRole("region", { name: "Forecast" });
    expect(region.tagName).toBe("SECTION");
    expect(
      within(region).getByRole("heading", { level: 2, name: "Forecast" }),
    ).toBeInTheDocument();
  });

  it.each([2, 3, 4, 5, 6] as const)("renders its title as h%i", (level) => {
    render(
      <HoloPanel headingLevel={level} title="Forecast">
        body
      </HoloPanel>,
    );

    expect(
      screen.getByRole("heading", { level, name: "Forecast" }),
    ).toBeInTheDocument();
  });

  it("gives two panels two different heading ids", () => {
    render(
      <>
        <HoloPanel title="One">a</HoloPanel>
        <HoloPanel title="Two">b</HoloPanel>
      </>,
    );

    expect(screen.getByRole("region", { name: "One" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Two" })).toBeInTheDocument();
  });

  it("forwards the ref, className and section props", () => {
    const ref = createRef<HTMLElement>();
    render(
      <HoloPanel
        className="custom"
        data-testid="holo"
        id="panel"
        ref={ref}
        title="Forecast"
      >
        body
      </HoloPanel>,
    );

    const region = screen.getByTestId("holo");
    expect(ref.current).toBe(region);
    expect(region).toHaveClass("custom");
    expect(region).toHaveAttribute("id", "panel");
  });

  it("sets data-depth only when a depth is given", () => {
    const { rerender } = render(<HoloPanel title="Forecast">body</HoloPanel>);
    expect(screen.getByRole("region")).not.toHaveAttribute("data-depth");

    rerender(
      <HoloPanel depth="z-3" title="Forecast">
        body
      </HoloPanel>,
    );
    expect(screen.getByRole("region")).toHaveAttribute("data-depth", "z-3");
  });

  it("lifts by the depth token and keeps the caller's style", () => {
    const { rerender } = render(<HoloPanel title="Forecast">body</HoloPanel>);
    expect(
      screen.getByRole("region").style.getPropertyValue("--holo-lift"),
    ).toBe("");

    rerender(
      <HoloPanel depth="z-3" style={{ opacity: 0.5 }} title="Forecast">
        body
      </HoloPanel>,
    );
    const region = screen.getByRole("region");
    expect(region.style.getPropertyValue("--holo-lift")).toBe(
      "var(--depth-z-3-offset)",
    );
    expect(region.style.opacity).toBe("0.5");
  });
});

describe("HoloPanel phase", () => {
  it.each(["loading", "streaming"] as const)("is busy while %s", (phase) => {
    render(
      <HoloPanel phase={phase} title="Forecast">
        body
      </HoloPanel>,
    );

    expect(screen.getByText("body")).toHaveAttribute("aria-busy", "true");
    expect(screen.getByRole("region")).toHaveAttribute("data-phase", phase);
  });

  it("keeps the status outside the busy body, so a reader still says the phase", () => {
    render(
      <HoloPanel phase="streaming" title="Forecast">
        body
      </HoloPanel>,
    );

    expect(screen.getByRole("region")).not.toHaveAttribute("aria-busy");
    expect(screen.getByRole("status").closest("[aria-busy]")).toBeNull();
  });

  it.each([undefined, "ready"] as const)("is not busy when %s", (phase) => {
    render(
      <HoloPanel phase={phase} title="Forecast">
        body
      </HoloPanel>,
    );

    expect(screen.getByText("body")).not.toHaveAttribute("aria-busy");
  });

  it("names the phase in a status region that holds nothing else", () => {
    render(
      <HoloPanel phase="streaming" title="Forecast">
        <p>partial answer</p>
      </HoloPanel>,
    );

    const status = screen.getByRole("status");
    expect(status).toHaveTextContent(/^Streaming$/);
    expect(status).not.toContainElement(screen.getByText("partial answer"));
    expect(screen.getByRole("region")).not.toHaveAttribute("aria-live");
  });

  it("keeps the status region mounted before a phase arrives", () => {
    const { rerender } = render(<HoloPanel title="Forecast">body</HoloPanel>);
    const status = screen.getByRole("status");
    expect(status).toBeEmptyDOMElement();

    rerender(
      <HoloPanel phase="loading" title="Forecast">
        body
      </HoloPanel>,
    );
    expect(screen.getByRole("status")).toBe(status);
    expect(status).toHaveTextContent("Loading");
  });

  it("does not announce streamed body text", () => {
    const { rerender } = render(
      <HoloPanel phase="streaming" title="Forecast">
        <p>one</p>
      </HoloPanel>,
    );
    const before = screen.getByRole("status").textContent;

    rerender(
      <HoloPanel phase="streaming" title="Forecast">
        <p>one two three</p>
      </HoloPanel>,
    );

    expect(screen.getByRole("status").textContent).toBe(before);
  });

  it("says Ready for assistive technology when the stream ends", () => {
    render(
      <HoloPanel phase="ready" title="Forecast">
        body
      </HoloPanel>,
    );

    expect(screen.getByRole("status")).toHaveTextContent("Ready");
    expect(screen.getByRole("status")).toHaveClass("sr-only");
  });

  it("takes its own words for each phase", () => {
    render(
      <HoloPanel
        labels={{ loading: "Chargement" }}
        phase="loading"
        title="Prévisions"
      >
        corps
      </HoloPanel>,
    );

    expect(screen.getByRole("status")).toHaveTextContent("Chargement");
  });
});

describe("HoloPanel error", () => {
  it("shows the problem in an alert and keeps the code as data", () => {
    render(
      <HoloPanel
        error={{ code: "stream-mismatch", message: "The stream stopped." }}
        phase="error"
        title="Forecast"
      >
        body
      </HoloPanel>,
    );

    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("The stream stopped.");
    expect(screen.getByRole("region")).toHaveAttribute("data-phase", "error");
    expect(screen.getByRole("region")).toHaveAttribute(
      "data-error-code",
      "stream-mismatch",
    );
    expect(screen.getByText("body")).not.toHaveAttribute("aria-busy");
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });

  it("shows no alert and no code without an error", () => {
    render(
      <HoloPanel phase="ready" title="Forecast">
        body
      </HoloPanel>,
    );

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.getByRole("region")).not.toHaveAttribute("data-error-code");
  });
});

describe("HoloPanel material", () => {
  it("is dense glass by default and sets the glass scope on itself", () => {
    render(<HoloPanel title="Forecast">body</HoloPanel>);

    const region = screen.getByRole("region");
    expect(region).toHaveAttribute("data-material", "glass");
    expect(region).toHaveAttribute("data-glass", "on");
    expect(region).toHaveClass("vllnt-glass", "vllnt-glass-dense");
  });

  it("draws solid when material is solid", () => {
    render(
      <HoloPanel material="solid" title="Forecast">
        body
      </HoloPanel>,
    );

    const region = screen.getByRole("region");
    expect(region).toHaveAttribute("data-material", "solid");
    expect(region).not.toHaveAttribute("data-glass");
  });
});

describe("HoloPanel glass layering", () => {
  it("draws glass on the first three nested panels", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => void 0);
    render(nested(HOLO_MAX_GLASS_LAYERS));

    expect(panels().map((panel) => panel.dataset.material)).toEqual([
      "glass",
      "glass",
      "glass",
    ]);
    expect(warn).not.toHaveBeenCalled();
  });

  it("draws the fourth and deeper panels solid and warns once in development", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => void 0);
    render(nested(HOLO_MAX_GLASS_LAYERS + 2));

    expect(panels().map((panel) => panel.dataset.material)).toEqual([
      "glass",
      "glass",
      "glass",
      "solid",
      "solid",
    ]);
    expect(panels().map((panel) => panel.hasAttribute("data-glass"))).toEqual([
      true,
      true,
      true,
      false,
      false,
    ]);
    expect(panels().map((panel) => panel.hasAttribute("data-capped"))).toEqual([
      false,
      false,
      false,
      true,
      false,
    ]);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining("HOLO_MAX_GLASS_LAYERS"),
    );
  });

  it("makes everything inside a solid panel solid, without a warning", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => void 0);
    render(
      <HoloPanel material="solid" title="Outer">
        <HoloPanel title="Inner">leaf</HoloPanel>
      </HoloPanel>,
    );

    expect(panels().map((panel) => panel.dataset.material)).toEqual([
      "solid",
      "solid",
    ]);
    expect(warn).not.toHaveBeenCalled();
  });

  it("counts only glass panels toward the cap", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => void 0);
    render(
      <HoloPanel title="One">
        <HoloPanel title="Two">
          <HoloPanel title="Three">leaf</HoloPanel>
        </HoloPanel>
      </HoloPanel>,
    );
    render(
      <HoloPanel title="Side one">
        <p>no panel between</p>
      </HoloPanel>,
    );

    expect(panels().every((panel) => panel.dataset.material === "glass")).toBe(
      true,
    );
    expect(warn).not.toHaveBeenCalled();
  });
});
