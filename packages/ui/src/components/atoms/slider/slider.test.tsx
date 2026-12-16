import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { Slider } from "./slider";

describe("Slider", () => {
  it("renders the track and thumb", () => {
    const { container } = render(
      <Slider defaultValue={[40]} max={100} step={1} />,
    );
    expect(container.querySelector("[role='slider']")).toBeInTheDocument();
  });

  it("respects the defaultValue", () => {
    const { container } = render(
      <Slider defaultValue={[40]} max={100} step={1} />,
    );
    const thumb = container.querySelector("[role='slider']");
    expect(thumb).toHaveValue("40");
    expect(thumb).toHaveAttribute("aria-valuenow", "40");
    expect(thumb).toHaveAttribute("aria-valuetext", "40");
  });

  it("gives every value its own thumb, named Minimum and Maximum in a range", () => {
    render(
      <Slider
        aria-label="Price range"
        defaultValue={[20, 80]}
        max={100}
        step={1}
      />,
    );
    const thumbs = screen.getAllByRole("slider");
    expect(thumbs.map((thumb) => (thumb as HTMLInputElement).value)).toEqual([
      "20",
      "80",
    ]);
    expect(thumbs.map((thumb) => thumb.getAttribute("aria-label"))).toEqual([
      "Price range Minimum",
      "Price range Maximum",
    ]);
  });

  it("names the two thumbs of a range from aria-labelledby too", () => {
    render(
      <>
        <span id="range-label">Brightness</span>
        <Slider
          aria-labelledby="range-label"
          defaultValue={[20, 80]}
          max={100}
          step={1}
        />
      </>,
    );

    expect(
      screen.getByRole("slider", { name: "Brightness Minimum" }),
    ).toHaveValue("20");
    expect(
      screen.getByRole("slider", { name: "Brightness Maximum" }),
    ).toHaveValue("80");
  });

  it("names the thumbs Minimum and Maximum when the range has no label", () => {
    render(<Slider defaultValue={[20, 80]} max={100} step={1} />);

    expect(screen.getByRole("slider", { name: "Minimum" })).toHaveValue("20");
    expect(screen.getByRole("slider", { name: "Maximum" })).toHaveValue("80");
  });

  it("takes each thumb's whole name from thumbLabels", () => {
    render(
      <Slider
        aria-label="Price range"
        defaultValue={[20, 80]}
        max={100}
        step={1}
        thumbLabels={["Lowest price", "Highest price"]}
      />,
    );

    expect(screen.getByRole("slider", { name: "Lowest price" })).toHaveValue(
      "20",
    );
    expect(screen.getByRole("slider", { name: "Highest price" })).toHaveValue(
      "80",
    );
  });

  it("falls back to the default name for a thumb without a thumbLabels entry", () => {
    render(
      <Slider
        aria-label="Price range"
        defaultValue={[20, 80]}
        max={100}
        step={1}
        thumbLabels={["Lowest price"]}
      />,
    );

    expect(
      screen.getByRole("slider", { name: "Lowest price" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("slider", { name: "Price range Maximum" }),
    ).toBeInTheDocument();
  });

  it("keeps the shared name for a single thumb and for three or more", () => {
    const { rerender } = render(
      <Slider aria-label="Volume" defaultValue={[40]} max={100} step={1} />,
    );
    expect(screen.getAllByRole("slider", { name: "Volume" })).toHaveLength(1);

    rerender(
      <Slider
        aria-label="Volume"
        defaultValue={[10, 40, 70]}
        max={100}
        step={1}
      />,
    );
    expect(screen.getAllByRole("slider", { name: "Volume" })).toHaveLength(3);
  });

  it("reports changes and commits as lists", () => {
    const handleChange = vi.fn();
    const handleCommit = vi.fn();
    render(
      <Slider
        aria-label="Volume"
        defaultValue={[40]}
        max={100}
        onValueChange={handleChange}
        onValueCommit={handleCommit}
        step={1}
      />,
    );
    const thumb = screen.getByRole("slider", { name: "Volume" });
    fireEvent.change(thumb, { target: { value: "55" } });
    expect(handleChange).toHaveBeenCalledWith([55]);
    expect(thumb).toHaveValue("55");
  });

  it("disables the slider when the disabled prop is set", () => {
    const { container } = render(
      <Slider defaultValue={[40]} disabled max={100} step={1} />,
    );
    expect(container.querySelector("[role='slider']")).toHaveAttribute(
      "data-disabled",
    );
  });

  it("merges the className prop on the root", () => {
    const { container } = render(
      <Slider className="extra" defaultValue={[40]} max={100} step={1} />,
    );
    expect(container.firstChild).toHaveClass("extra");
  });

  it("names the thumb from aria-label and aria-labelledby", () => {
    const { rerender } = render(
      <Slider aria-label="Volume" defaultValue={[40]} max={100} step={1} />,
    );
    expect(screen.getByRole("slider", { name: "Volume" })).toBeInTheDocument();
    rerender(
      <>
        <span id="slider-label">Brightness</span>
        <Slider
          aria-labelledby="slider-label"
          defaultValue={[40]}
          max={100}
          step={1}
        />
      </>,
    );
    expect(
      screen.getByRole("slider", { name: "Brightness" }),
    ).toBeInTheDocument();
  });
});

/** What the form around `container` would submit. */
function submitted(container: HTMLElement): FormData {
  const form = container.querySelector("form");
  if (!form) {
    throw new Error("no <form> rendered");
  }
  return new FormData(form);
}

describe("Slider 0.3.0 API", () => {
  it("renders its single child as the slider with asChild", () => {
    render(
      <Slider
        aria-label="Volume"
        asChild
        className="extra"
        defaultValue={[40]}
        max={100}
        step={1}
      >
        <section data-testid="root" />
      </Slider>,
    );
    const root = screen.getByTestId("root");
    expect(root.tagName).toBe("SECTION");
    expect(root).toHaveClass("extra");
    expect(screen.getByRole("slider", { name: "Volume" })).toBeInTheDocument();
  });

  it("posts one input per thumb of a range, named name[]", () => {
    const { container } = render(
      <form>
        <Slider
          aria-label="Price"
          defaultValue={[20, 80]}
          max={100}
          name="price"
          step={1}
        />
      </form>,
    );
    const data = submitted(container);
    expect(data.getAll("price[]")).toEqual(["20", "80"]);
    expect([...data.keys()]).toEqual(["price[]", "price[]"]);
  });

  it("posts a single thumb under name", () => {
    const { container } = render(
      <form>
        <Slider
          aria-label="Volume"
          defaultValue={[40]}
          max={100}
          name="volume"
          step={1}
        />
      </form>,
    );
    expect([...submitted(container).entries()]).toEqual([["volume", "40"]]);
  });

  it("posts the current values of a controlled range", () => {
    const { container, rerender } = render(
      <form>
        <Slider
          aria-label="Price"
          max={100}
          name="price"
          step={1}
          value={[10, 90]}
        />
      </form>,
    );
    rerender(
      <form>
        <Slider
          aria-label="Price"
          max={100}
          name="price"
          step={1}
          value={[30, 70]}
        />
      </form>,
    );
    expect(submitted(container).getAll("price[]")).toEqual(["30", "70"]);
  });

  it("posts nothing when disabled", () => {
    const { container } = render(
      <form>
        <Slider
          aria-label="Price"
          defaultValue={[20, 80]}
          disabled
          max={100}
          name="price"
          step={1}
        />
      </form>,
    );
    expect([...submitted(container).keys()]).toEqual([]);
  });

  it("commits the list on every key step, as Radix did", () => {
    const handleCommit = vi.fn();
    render(
      <Slider
        aria-label="Volume"
        defaultValue={[40]}
        max={100}
        onValueCommit={handleCommit}
        step={1}
      />,
    );
    const thumb = screen.getByRole("slider", { name: "Volume" });
    fireEvent.keyDown(thumb, { key: "ArrowRight" });
    expect(handleCommit).toHaveBeenCalledTimes(1);
    expect(handleCommit).toHaveBeenLastCalledWith([41]);
    fireEvent.keyDown(thumb, { key: "ArrowRight" });
    expect(handleCommit).toHaveBeenCalledTimes(2);
    expect(handleCommit).toHaveBeenLastCalledWith([42]);
  });

  it("does not commit a key step a second time on key up or blur", () => {
    const handleCommit = vi.fn();
    render(
      <Slider
        aria-label="Volume"
        defaultValue={[40]}
        max={100}
        onValueCommit={handleCommit}
        step={1}
      />,
    );
    const thumb = screen.getByRole("slider", { name: "Volume" });
    fireEvent.keyDown(thumb, { key: "ArrowRight" });
    fireEvent.keyUp(thumb, { key: "ArrowRight" });
    fireEvent.focusOut(thumb);
    expect(handleCommit).toHaveBeenCalledTimes(1);
  });

  it("does not commit a key press that leaves the value where it was", () => {
    const handleCommit = vi.fn();
    render(
      <Slider
        aria-label="Volume"
        defaultValue={[100]}
        max={100}
        onValueCommit={handleCommit}
        step={1}
      />,
    );
    const thumb = screen.getByRole("slider", { name: "Volume" });
    fireEvent.keyDown(thumb, { key: "ArrowRight" });
    fireEvent.keyUp(thumb, { key: "ArrowRight" });
    expect(handleCommit).not.toHaveBeenCalled();
  });

  it("reports the change before the commit of a key step", () => {
    const calls: string[] = [];
    render(
      <Slider
        aria-label="Volume"
        defaultValue={[40]}
        max={100}
        onValueChange={() => calls.push("change")}
        onValueCommit={() => calls.push("commit")}
        step={1}
      />,
    );
    fireEvent.keyDown(screen.getByRole("slider", { name: "Volume" }), {
      key: "ArrowRight",
    });
    expect(calls).toEqual(["change", "commit"]);
  });

  it("commits the list when the thumb loses focus after a change", () => {
    const handleCommit = vi.fn();
    render(
      <Slider
        aria-label="Volume"
        defaultValue={[40]}
        max={100}
        onValueCommit={handleCommit}
        step={1}
      />,
    );
    const thumb = screen.getByRole("slider", { name: "Volume" });
    fireEvent.change(thumb, { target: { value: "55" } });
    fireEvent.focusOut(thumb);
    expect(handleCommit).toHaveBeenCalledWith([55]);
  });

  it("takes a ref typed for the span Radix rendered", () => {
    const ref = { current: null as HTMLSpanElement | null };
    render(<Slider defaultValue={[40]} max={100} ref={ref} step={1} />);
    expect(ref.current).toBeInstanceOf(HTMLElement);
  });

  it.each([true, false])(
    "keeps a thumb behind its neighbour with preserveThumbOrder={%s}",
    (preserveThumbOrder) => {
      const { container } = render(
        <Slider
          aria-label="Price"
          defaultValue={[78, 80]}
          max={100}
          preserveThumbOrder={preserveThumbOrder}
          step={1}
        />,
      );
      const lower = screen.getByRole("slider", { name: "Price Minimum" });
      const upper = screen.getByRole("slider", { name: "Price Maximum" });
      Array.from({ length: 5 }, () =>
        fireEvent.keyDown(lower, { key: "ArrowRight" }),
      );
      expect(
        [lower, upper].map((thumb) => thumb.getAttribute("aria-valuetext")),
      ).toEqual(["80", "80"]);
      expect(container.innerHTML.toLowerCase()).not.toContain("preservethumb");
    },
  );

  it("ignores children without asChild", () => {
    render(
      <Slider aria-label="Volume" defaultValue={[40]} max={100} step={1}>
        <p>ignored</p>
      </Slider>,
    );
    expect(screen.queryByText("ignored")).toBeNull();
  });

  it("keeps the child's own children as content with asChild", () => {
    render(
      <Slider
        aria-label="Volume"
        asChild
        defaultValue={[40]}
        max={100}
        step={1}
      >
        <section data-testid="root">
          <p>Volume help</p>
        </section>
      </Slider>,
    );
    const root = screen.getByTestId("root");
    expect(within(root).getByText("Volume help")).toBeInTheDocument();
    expect(within(root).getByRole("slider")).toBeInTheDocument();
  });

  it("passes the root's onChange the thumbs' change events", () => {
    const handleChange = vi.fn();
    render(
      <Slider
        aria-label="Volume"
        defaultValue={[40]}
        max={100}
        onChange={handleChange}
        step={1}
      />,
    );
    fireEvent.change(screen.getByRole("slider", { name: "Volume" }), {
      target: { value: "55" },
    });
    expect(handleChange).toHaveBeenCalled();
  });
});

const ariaOf = (thumb: HTMLElement) => ({
  max: thumb.getAttribute("aria-valuemax"),
  min: thumb.getAttribute("aria-valuemin"),
  now: thumb.getAttribute("aria-valuenow"),
});

describe("Slider aria values, as in 0.3.0", () => {
  it("gives a single thumb its value and the slider's own bounds", () => {
    render(
      <Slider aria-label="Rollout" defaultValue={[40]} max={90} min={10} />,
    );

    expect(ariaOf(screen.getByRole("slider"))).toEqual({
      max: "90",
      min: "10",
      now: "40",
    });
  });

  it("gives each thumb of a range the slider's bounds, not its neighbour's", () => {
    render(<Slider aria-label="Price" defaultValue={[20, 80]} />);

    const thumbs = screen.getAllByRole("slider");

    expect(thumbs.map(ariaOf)).toEqual([
      { max: "100", min: "0", now: "20" },
      { max: "100", min: "0", now: "80" },
    ]);
    expect(thumbs.map((thumb) => thumb.getAttribute("max"))).toEqual([
      "80",
      "100",
    ]);
  });

  it("follows the keys of an uncontrolled slider", () => {
    render(<Slider aria-label="Rollout" defaultValue={[40]} />);
    const thumb = screen.getByRole("slider");

    fireEvent.keyDown(thumb, { key: "ArrowRight" });
    fireEvent.keyDown(thumb, { key: "ArrowRight" });

    expect(thumb).toHaveAttribute("aria-valuenow", "42");
  });

  it("follows the value of a controlled slider", () => {
    const { rerender } = render(<Slider aria-label="Rollout" value={[25]} />);
    expect(screen.getByRole("slider")).toHaveAttribute("aria-valuenow", "25");

    rerender(<Slider aria-label="Rollout" value={[70]} />);

    expect(screen.getByRole("slider")).toHaveAttribute("aria-valuenow", "70");
  });

  it("follows both thumbs of a controlled range", () => {
    const { rerender } = render(<Slider aria-label="Price" value={[10, 60]} />);

    rerender(<Slider aria-label="Price" value={[30, 90]} />);

    expect(
      screen.getAllByRole("slider").map((thumb) => ariaOf(thumb).now),
    ).toEqual(["30", "90"]);
  });

  it("keeps ui-sdk's aria-valuetext", () => {
    render(<Slider aria-label="Rollout" defaultValue={[40]} />);

    expect(screen.getByRole("slider")).toHaveAttribute("aria-valuetext", "40");
  });
});

const part = (container: HTMLElement, slot: string) => {
  const element = container.querySelector(`[data-slot="slider-${slot}"]`);
  if (!(element instanceof HTMLElement)) throw new Error(`No ${slot}`);
  return element;
};

describe("Slider part classes and thumbProps", () => {
  it("merges each part's className with its defaults", () => {
    const { container } = render(
      <Slider
        aria-label="Volume"
        className="h-2.5"
        controlClassName="gap-1"
        defaultValue={[40]}
        rangeClassName="bg-success"
        thumbClassName="size-6"
        trackClassName="bg-muted"
      />,
    );
    expect(part(container, "control")).toHaveClass("relative", "gap-1");
    expect(part(container, "track")).toHaveClass("rounded-full", "bg-muted");
    expect(part(container, "track")).not.toHaveClass("bg-secondary");
    expect(part(container, "indicator")).toHaveClass("absolute", "bg-success");
    expect(part(container, "indicator")).not.toHaveClass("bg-primary");
    expect(part(container, "thumb")).toHaveClass("rounded-full", "size-6");
    expect(part(container, "thumb")).not.toHaveClass("size-5");
    expect(container.innerHTML.toLowerCase()).not.toMatch(
      /(control|range|thumb|track)classname/,
    );
  });

  it("keeps the default part classes without the new props", () => {
    const { container } = render(
      <Slider aria-label="Volume" defaultValue={[40]} />,
    );
    expect(part(container, "control").className).toBe(
      "relative flex w-full items-center",
    );
    expect(part(container, "track").className).toBe(
      "relative h-2 w-full grow overflow-hidden rounded-full bg-secondary forced-colors:border forced-colors:border-[color:ButtonText]",
    );
    expect(part(container, "indicator").className).toBe(
      "absolute h-full bg-primary forced-colors:bg-[color:Highlight]",
    );
  });

  it("passes thumbProps to every thumb, over the slider's name", () => {
    render(
      <Slider
        aria-label="Volume"
        defaultValue={[40]}
        thumbProps={{ "aria-label": "Music volume", "data-part": "knob" }}
      />,
    );
    expect(
      screen.getByRole("slider", { name: "Music volume" }),
    ).toBeInTheDocument();
    expect(
      document.querySelector('[data-slot="slider-thumb"]'),
    ).toHaveAttribute("data-part", "knob");
  });

  it("calls a thumbProps function with each thumb's index", () => {
    render(
      <Slider
        defaultValue={[20, 80]}
        thumbLabels={["Minimum price", "Maximum price"]}
        thumbProps={(index) => ({ "data-thumb": String(index) })}
      />,
    );
    expect(
      screen
        .getByRole("slider", { name: "Minimum price" })
        .closest("[data-thumb]"),
    ).toHaveAttribute("data-thumb", "0");
    expect(
      screen
        .getByRole("slider", { name: "Maximum price" })
        .closest("[data-thumb]"),
    ).toHaveAttribute("data-thumb", "1");
  });
});
