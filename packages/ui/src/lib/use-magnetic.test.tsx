import { fireEvent, render } from "@testing-library/react";
import type { ReactElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { stubAnimationFrame } from "../__tests__/stub-animation-frame";
import { stubMatchMedia } from "../__tests__/stub-match-media";
import { Magnetic } from "../components/atoms/magnetic/magnetic";
import { MagneticButton } from "../components/atoms/magnetic-button/magnetic-button";

const SQUARE: DOMRect = {
  bottom: 100,
  height: 100,
  left: 0,
  right: 100,
  toJSON: () => ({}),
  top: 0,
  width: 100,
  x: 0,
  y: 0,
};

const CASES = [
  {
    name: "Magnetic",
    tag: "DIV",
    ui: (strength?: number) => <Magnetic strength={strength}>Pull me</Magnetic>,
  },
  {
    name: "MagneticButton",
    tag: "BUTTON",
    ui: (strength?: number) => (
      <MagneticButton strength={strength}>Pull me</MagneticButton>
    ),
  },
];

function pull(element: ReactElement) {
  const { container } = render(element);
  const target = container.firstChild;
  if (!(target instanceof HTMLElement)) throw new Error("Expected element");
  vi.spyOn(target, "getBoundingClientRect").mockReturnValue(SQUARE);
  fireEvent(
    target,
    new MouseEvent("pointermove", { bubbles: true, clientX: 100, clientY: 0 }),
  );
  const visual =
    target instanceof HTMLButtonElement ? target.firstElementChild : target;
  if (!(visual instanceof HTMLElement))
    throw new Error("Expected visual element");
  return { target, visual };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("useMagnetic", () => {
  it.each(CASES)(
    "$name pulls toward the pointer by the strength it was given",
    ({ tag, ui }) => {
      stubMatchMedia();
      const frames = stubAnimationFrame();
      const { target, visual } = pull(ui(0.5));
      frames.flush();
      expect(target.tagName).toBe(tag);
      expect(visual.style.transform).toBe("translate(25px, -25px)");
    },
  );

  it.each(CASES)("$name pulls by 0.4 by default", ({ ui }) => {
    stubMatchMedia();
    const frames = stubAnimationFrame();
    const { visual } = pull(ui());
    frames.flush();
    expect(visual.style.transform).toBe("translate(20px, -20px)");
  });

  it.each(CASES)("$name stays put under reduced motion", ({ ui }) => {
    stubMatchMedia(true);
    const frames = stubAnimationFrame();
    const { visual } = pull(ui());
    expect(frames.pending()).toBe(0);
    expect(visual.style.transform).toBe("");
  });
});
