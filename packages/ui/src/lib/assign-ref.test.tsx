import { createRef, type ReactElement } from "react";

import { render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { stubMatchMedia } from "../__tests__/stub-match-media";
import { BlurReveal } from "../components/atoms/blur-reveal/blur-reveal";
import { Dock, DockIcon } from "../components/atoms/dock/dock";
import { PromptInput } from "../components/atoms/prompt-input/prompt-input";
import { RevealText } from "../components/atoms/reveal-text/reveal-text";
import { TextAnimate } from "../components/atoms/text-animate/text-animate";
import { TextReveal } from "../components/atoms/text-reveal/text-reveal";
import { Toolbar } from "../components/atoms/toolbar/toolbar";
import {
  ChronoEvent,
  ChronologicalTimeline,
} from "../components/organisms/chronological-timeline/chronological-timeline";
import {
  StoryMap,
  StoryMapChapter,
} from "../components/organisms/story-map/story-map";

import { assignRef } from "./ui-sdk";

type RefCase = {
  name: string;
  tag: string;
  ui: (ref: (node: HTMLElement | null) => void) => ReactElement;
};

const CASES: RefCase[] = [
  {
    name: "TextAnimate",
    tag: "DIV",
    ui: (ref) => <TextAnimate ref={ref}>Hello</TextAnimate>,
  },
  {
    name: "Dock",
    tag: "DIV",
    ui: (ref) => (
      <Dock ref={ref}>
        <DockIcon>Home</DockIcon>
      </Dock>
    ),
  },
  {
    name: "RevealText",
    tag: "DIV",
    ui: (ref) => <RevealText ref={ref}>Headline</RevealText>,
  },
  {
    name: "TextReveal",
    tag: "DIV",
    ui: (ref) => <TextReveal ref={ref}>Read this line</TextReveal>,
  },
  {
    name: "BlurReveal",
    tag: "DIV",
    ui: (ref) => <BlurReveal ref={ref}>Content</BlurReveal>,
  },
  {
    name: "Toolbar",
    tag: "DIV",
    ui: (ref) => (
      <Toolbar aria-label="Actions" ref={ref}>
        <button type="button">One</button>
      </Toolbar>
    ),
  },
  {
    name: "PromptInput",
    tag: "TEXTAREA",
    ui: (ref) => <PromptInput ref={ref} />,
  },
  {
    name: "StoryMapChapter",
    tag: "ARTICLE",
    ui: (ref) => (
      <StoryMap>
        <StoryMapChapter
          center={[12.49, 41.89]}
          id="rome"
          ref={ref}
          title="Rome"
        >
          <p>Rome fell.</p>
        </StoryMapChapter>
      </StoryMap>
    ),
  },
  {
    name: "ChronoEvent",
    tag: "ARTICLE",
    ui: (ref) => (
      <ChronologicalTimeline title="History">
        <ChronoEvent date="1957" id="sputnik" ref={ref} title="Sputnik 1" />
      </ChronologicalTimeline>
    ),
  },
];

describe("assignRef", () => {
  it("calls a callback ref with the element", () => {
    const ref = vi.fn();
    const element = document.createElement("div");
    assignRef(ref, element);
    expect(ref).toHaveBeenCalledTimes(1);
    expect(ref).toHaveBeenCalledWith(element);
  });

  it("sets the current value of an object ref", () => {
    const ref = createRef<HTMLElement>();
    const element = document.createElement("div");
    assignRef(ref, element);
    expect(ref.current).toBe(element);
    assignRef(ref, null);
    expect(ref.current).toBeNull();
  });

  it("does nothing without a ref", () => {
    expect(() => {
      assignRef(undefined, document.createElement("div"));
    }).not.toThrow();
  });
});

describe("components that pass their ref on", () => {
  beforeEach(() => {
    stubMatchMedia();
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        disconnect = vi.fn();
        observe = vi.fn();
        takeRecords = vi.fn();
        unobserve = vi.fn();
      },
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it.each(CASES)(
    "$name gives its element to a callback ref and clears it on unmount",
    ({ tag, ui }) => {
      const nodes: (HTMLElement | null)[] = [];
      const { container, unmount } = render(
        ui((node) => {
          nodes.push(node);
        }),
      );
      const [element] = nodes;
      expect(element?.tagName).toBe(tag);
      expect(element && container.contains(element)).toBe(true);
      unmount();
      expect(nodes.slice(-1)).toEqual([null]);
    },
  );
});
