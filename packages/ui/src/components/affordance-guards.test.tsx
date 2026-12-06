import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";

import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "./atoms/hover-card/hover-card";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "./atoms/tooltip/tooltip";

/*
 * The affordance contract (docs/foundations/SPATIAL.md §4.2) as source scans.
 * Each scan drops comments first, so prose never counts.
 *
 * A1  A component folder with a `hover:` class and nothing interactive fails.
 * A2  Tooltip and HoverCard triggers open on keyboard focus, and every use of
 *     one in a component has a focus path.
 * A3  A component file that renders an interactive element and has no
 *     `focus-visible` style fails.
 */

const COMPONENTS_ROOT = import.meta.dirname;
const SKIPPED =
  /\.(?:stories|test|visual|visual\.fixture|spec)\.tsx?$|\.test-d\.tsx?$|\.definition\.ts$|(?:^|[/\\])__tests__[/\\]/;

function listSourceFiles(directory: string): string[] {
  return readdirSync(directory).flatMap((entry) => {
    const path = join(directory, entry);
    if (statSync(path).isDirectory()) {
      return listSourceFiles(path);
    }
    return /\.tsx?$/.test(path) && !SKIPPED.test(path) ? [path] : [];
  });
}

/** Source without comments; a `//` right after `:` (a URL) stays. */
function code(source: string): string {
  return source
    .replaceAll(/\/\*[\s\S]*?\*\//g, "")
    .replaceAll(/(^|[^:"'`\\])\/\/.*$/gm, "$1");
}

const FILES = listSourceFiles(COMPONENTS_ROOT).map((path) => ({
  code: code(readFileSync(path, "utf8")),
  file: relative(COMPONENTS_ROOT, path).split(sep).join("/"),
}));

const CLASS_DELIMITERS = /[\s"'`{}()]+/;

/* ---------------------------------------------------------------- A1 --- */

/**
 * A class token that responds to the pointer on its own element: `hover:` or
 * `[&:hover]:`. `group-hover:` and `peer-hover:` follow another element, so
 * the scan leaves them out.
 */
function hoverClasses(source: string): string[] {
  return source
    .split(CLASS_DELIMITERS)
    .filter((token) => /(?:^|:)(?:hover|\[&:hover\]):/.test(token));
}

/**
 * Something in the folder a user can act on: a native control, an
 * interactive role, a tab stop, a click or key handler, a link, a ui-sdk or
 * library part that acts (Trigger, Close, Item…), or `asChild`, which renders
 * the caller's own element.
 */
const INTERACTIVE =
  /<(?:button|a|input|select|textarea|summary|label|details)[\s/>]|\brole=\{?\s*["'](?:button|link|tab|menuitem\w*|option|checkbox|radio|switch|slider|treeitem|gridcell|spinbutton|combobox|textbox|searchbox)["']|\btabIndex=|\bon(?:Click|PointerDown|MouseDown|KeyDown)=|\bhref=|<[A-Z][\w.]*?(?:Trigger|Close|Item|Action|Cancel|Button|Link|Toggle|Checkbox|Switch|Input|Select|Tab|Radio|Thumb|Handle)(?:Primitive|Part)?[\s/>]|\basChild\b(?!\??:)|\bLinkComponent\b/;

/** Folders whose hover is the contract's, with the reason. */
const HOVER_ALLOWED: Readonly<Record<string, string>> = {
  "atoms/table":
    "TableRow styles data-[state=selected]: rows are selectable, and a selectable row is the action (SPATIAL.md §4.2 rule 2).",
};

/** `atoms/badge/badge.recipe.ts` → `atoms/badge`; a top-level file has none. */
function componentFolder(file: string): string | undefined {
  const parts = file.split("/");
  return parts.length > 2 ? parts.slice(0, 2).join("/") : undefined;
}

/** Each folder with a hover class and nothing interactive, with its hovers. */
function staticHoverFolders(): Map<string, string[]> {
  const folders = new Map<string, typeof FILES>();
  FILES.forEach((entry) => {
    const folder = componentFolder(entry.file);
    if (folder !== undefined) {
      folders.set(folder, [...(folders.get(folder) ?? []), entry]);
    }
  });
  return new Map(
    [...folders].flatMap(([folder, entries]): [string, string[]][] => {
      const hovers = entries.flatMap(({ code: source, file }) =>
        hoverClasses(source).map((token) => `${file}: ${token}`),
      );
      const acts = entries.some(({ code: source }) => INTERACTIVE.test(source));
      return hovers.length > 0 && !acts ? [[folder, hovers]] : [];
    }),
  );
}

describe("A1: static surfaces never respond", () => {
  it("counts hover on the element itself, not on a group or peer", () => {
    expect(
      hoverClasses(
        'cn("hover:bg-secondary group-hover:opacity-100 data-[x]:hover:underline [&:hover]:bg-secondary")',
      ),
    ).toEqual([
      "hover:bg-secondary",
      "data-[x]:hover:underline",
      "[&:hover]:bg-secondary",
    ]);
  });

  it("sees a control, a role, a part that acts or asChild as interactive", () => {
    const interactive = [
      "<button type='button'>",
      '<a href="#">',
      'role="tab"',
      "onClick={go}",
      "<AccordionTriggerPrimitive className",
      "<DialogClose aria-label",
      "asChild",
    ];
    expect(interactive.filter((source) => !INTERACTIVE.test(source))).toEqual(
      [],
    );
    const inert = [
      '<div className="hover:bg-secondary">',
      "React.ComponentProps<HTMLTableElement>",
      "asChild?: boolean;",
    ];
    expect(inert.filter((source) => INTERACTIVE.test(source))).toEqual([]);
  });

  it("has no hover class on a component with nothing to act on", () => {
    const offenders = [...staticHoverFolders()]
      .filter(([folder]) => !(folder in HOVER_ALLOWED))
      .flatMap(([, hovers]) => hovers);
    expect(
      offenders,
      "A static surface (a card, tile, row or badge with no interactive element or role) must not change on hover. Remove the hover: class, or make the whole surface the action (a link or button) so it follows the affordance contract (SPATIAL.md §4.2 rule 2).",
    ).toEqual([]);
  });

  it("lists only folders that still need their exception", () => {
    const offenders = staticHoverFolders();
    expect(
      Object.keys(HOVER_ALLOWED).filter((folder) => !offenders.has(folder)),
      "Remove these folders from HOVER_ALLOWED: they no longer have a hover class without an interactive element.",
    ).toEqual([]);
  });
});

/* ---------------------------------------------------------------- A2 --- */

/**
 * Uses of a trigger with `asChild`: the child is the trigger, so a person
 * checks its focus path. Each entry says why the child takes focus.
 */
const AS_CHILD_TRIGGERS: Readonly<Record<string, string>> = {
  "molecules/copy-button/copy-button.tsx":
    "The child is the copy <button> (CopyButton's own trigger element).",
};

/** Opening tags of Tooltip and HoverCard triggers; a `=>` in a prop does not end one. */
const TRIGGER_TAG = /<(TooltipTrigger|HoverCardTrigger)\b((?:=>|[^>])*)>/g;

function triggerProblems(file: string, source: string): string[] {
  return [...source.matchAll(TRIGGER_TAG)].flatMap(([, name, attributes]) => {
    if (/\basChild\b/.test(attributes ?? "")) {
      return file in AS_CHILD_TRIGGERS
        ? []
        : [
            `${file}: <${name} asChild> wraps an element this test cannot see. Make sure the child takes focus (a <button>, a link with href, or tabIndex={0}), then add the file to AS_CHILD_TRIGGERS with the reason.`,
          ];
    }
    if (/\bdisabled\b/.test(attributes ?? "")) {
      return [
        `${file}: <${name} disabled> cannot take focus, so its tip is hover-only. Keep the trigger enabled and show the disabled state with aria-disabled.`,
      ];
    }
    if (name === "HoverCardTrigger" && !/\bhref=/.test(attributes ?? "")) {
      return [
        `${file}: <HoverCardTrigger> renders an <a>, which takes focus only with an href. Pass href, or use asChild over a focusable element.`,
      ];
    }
    return [];
  });
}

/** ui-sdk opens on focus after a key press, as a browser shows :focus-visible. */
function focusWithKeyboard(element: HTMLElement): void {
  act(() => {
    element.focus();
    element.blur();
  });
  fireEvent.keyDown(document.body, { key: "Tab" });
  act(() => {
    element.focus();
  });
}

describe("A2: nothing is hover-only", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("opens a Tooltip when its trigger gets keyboard focus", () => {
    render(
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger>Save</TooltipTrigger>
          <TooltipContent>Saves the draft</TooltipContent>
        </Tooltip>
      </TooltipProvider>,
    );
    focusWithKeyboard(screen.getByRole("button", { name: "Save" }));
    expect(
      screen.getByText("Saves the draft"),
      "Tooltip must open when its trigger gets keyboard focus (WCAG 1.4.13). Check the ui-sdk focus opening in atoms/tooltip/tooltip.tsx.",
    ).toBeInTheDocument();
  });

  it("opens a HoverCard when its link gets keyboard focus", async () => {
    vi.useFakeTimers();
    render(
      <HoverCard>
        <HoverCardTrigger href="#profile">Ada</HoverCardTrigger>
        <HoverCardContent>Profile card</HoverCardContent>
      </HoverCard>,
    );
    focusWithKeyboard(screen.getByRole("link", { name: "Ada" }));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(800);
    });
    expect(
      screen.getByText("Profile card"),
      "HoverCard must open when its trigger gets keyboard focus (WCAG 1.4.13). Check the ui-sdk focus opening in atoms/hover-card/hover-card.tsx.",
    ).toBeInTheDocument();
  });

  it("finds an asChild trigger and a HoverCard trigger with no href", () => {
    expect(
      triggerProblems("x.tsx", "<TooltipTrigger onClick={() => go()} asChild>"),
    ).toHaveLength(1);
    expect(triggerProblems("x.tsx", "<HoverCardTrigger>")).toHaveLength(1);
    expect(triggerProblems("x.tsx", '<HoverCardTrigger href="/a">')).toEqual(
      [],
    );
    expect(triggerProblems("x.tsx", "<TooltipTrigger>")).toEqual([]);
    expect(
      triggerProblems("x.tsx", "<TooltipTrigger disabled={busy}>"),
    ).toHaveLength(1);
  });

  it("gives every trigger used in a component a focus path", () => {
    const problems = FILES.filter(
      ({ file }) =>
        !file.startsWith("atoms/tooltip/") &&
        !file.startsWith("atoms/hover-card/"),
    ).flatMap(({ code: source, file }) => triggerProblems(file, source));
    expect(problems).toEqual([]);
  });

  it("lists only files that still use an asChild trigger", () => {
    const stale = Object.keys(AS_CHILD_TRIGGERS).filter(
      (file) =>
        !FILES.some(
          (entry) =>
            entry.file === file &&
            /<(?:TooltipTrigger|HoverCardTrigger)\b(?:=>|[^>])*\basChild\b/.test(
              entry.code,
            ),
        ),
    );
    expect(
      stale,
      "Remove these files from AS_CHILD_TRIGGERS: they no longer use an asChild trigger.",
    ).toEqual([]);
  });
});

/* ---------------------------------------------------------------- A3 --- */

/** An element a keyboard user reaches, rendered by the file itself. */
const RENDERS_INTERACTIVE =
  /<(?:button|a|select|textarea|summary)[\s/>]|<input(?![^>]*type=["']hidden["'])[\s/>]|\brole=\{?\s*["'](?:button|link|tab|menuitem\w*|option|checkbox|radio|switch|slider|treeitem|gridcell|spinbutton|combobox|textbox)["']|\btabIndex=\{\s*0\s*\}/;

const FOCUS_FIX =
  "Give each interactive element the --ring focus ring: focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 (DESIGN.md, Focus rings visible; SPATIAL.md §4.2).";

/** Files with no focus ring of their own on purpose. */
const FOCUS_ALLOWED: Readonly<Record<string, string>> = {
  "atoms/button/unstyled-button.tsx":
    "The unstyled primitive draws nothing; Button adds the ring on top of it.",
};

/**
 * Known gaps on main when this guard landed (#848): each renders an
 * interactive element with no focus-visible style. The list can shrink and
 * never grow: a fixed file must leave it, and FOCUS_PENDING_CEILING stops a
 * new file joining it.
 */
const FOCUS_PENDING: readonly string[] = [
  "atoms/animated-tabs/animated-tabs.tsx",
  "atoms/animated-testimonials/animated-testimonials.tsx",
  "atoms/card-flip/card-flip.tsx",
  "atoms/checklist/checklist.tsx",
  "atoms/era-comparison/era-comparison.tsx",
  "atoms/floating-action-button/floating-action-button.tsx",
  "atoms/magnetic-button/magnetic-button.tsx",
  "atoms/object-handle/object-handle.tsx",
  "atoms/prompt-input/prompt-input.tsx",
  "atoms/property-section/property-section.tsx",
  "atoms/quiz/quiz.tsx",
  "atoms/share-section/share-section.tsx",
  "atoms/skip-link/skip-link.tsx",
  "atoms/social-fab/social-fab.tsx",
  "atoms/step-by-step/step-by-step.tsx",
  "atoms/step-navigation/step-navigation.tsx",
  "atoms/table-of-contents/table-of-contents.tsx",
  "atoms/table-of-contents-panel/table-of-contents-panel.tsx",
  "atoms/toast/toast.tsx",
  "atoms/tutorial-intro-content/tutorial-intro-content.tsx",
  "atoms/video-embed/video-embed.tsx",
  "atoms/view-switcher/view-switcher.tsx",
  "atoms/workspace-switcher/workspace-switcher.tsx",
  "molecules/ai-tool-call-display/ai-tool-call-display.tsx",
  "molecules/calendar/calendar-navigation.tsx",
  "molecules/calendar/calendar-week-number.tsx",
  "molecules/civilization-card/civilization-card.tsx",
  "molecules/content-intro/content-intro.tsx",
  "molecules/cookie-consent/cookie-consent.tsx",
  "molecules/exercise/exercise.tsx",
  "molecules/filter-bar/filter-bar.tsx",
  "molecules/knowledge-check/knowledge-check.tsx",
  "molecules/number-input/number-input.tsx",
  "molecules/pricing-table/pricing-table.tsx",
  "molecules/scope-selector/scope-selector.tsx",
  "molecules/sidebar/sidebar.tsx",
  "molecules/site-footer/site-footer.tsx",
  "molecules/tutorial-filters/tutorial-filters.tsx",
  "organisms/combobox/combobox.tsx",
  "organisms/flow-diagram/flow-controls.tsx",
  "organisms/flow-diagram/flow-error-boundary.tsx",
  "organisms/historic-timeline/historic-timeline.tsx",
  "organisms/mdx-content/mdx-content.tsx",
  "organisms/search-dialog/search-dialog.tsx",
  "organisms/share-dialog/share-dialog.tsx",
  "organisms/site-header/nav-parts.tsx",
  "organisms/site-header/network-list.tsx",
  "organisms/site-header/network-switcher.tsx",
  "organisms/site-header-static/site-header-static.tsx",
  "organisms/slideshow/slideshow.tsx",
  "organisms/tutorial-mdx/tutorial-mdx.tsx",
];

/**
 * The most files FOCUS_PENDING may hold: 55 when the guard landed. Each A3
 * follow-up that fixes files lowers it to the new length.
 */
const FOCUS_PENDING_CEILING = 51;

/** A component draws the ring inline or through the shared card-link classes. */
function stylesFocus(source: string): boolean {
  return (
    source.includes("focus-visible") || /\bCARD_LINK_FOCUS_RING\b/.test(source)
  );
}

function missingFocusStyle(): string[] {
  return FILES.filter(
    ({ code: source, file }) =>
      file.endsWith(".tsx") &&
      RENDERS_INTERACTIVE.test(source) &&
      !stylesFocus(source) &&
      !(file in FOCUS_ALLOWED),
  ).map(({ file }) => file);
}

describe("A3: focus is always visible", () => {
  it("recognizes inline focus styles and the shared card-link ring", () => {
    expect(stylesFocus('className="focus-visible:ring-2"')).toBe(true);
    expect(stylesFocus("className={`block ${CARD_LINK_FOCUS_RING}`}")).toBe(
      true,
    );
    expect(stylesFocus('className="block h-full"')).toBe(false);
    expect(stylesFocus("NOT_CARD_LINK_FOCUS_RING")).toBe(false);
  });

  it("sees native controls, roles and tab stops, not hidden inputs", () => {
    expect(RENDERS_INTERACTIVE.test("<button type='button'>")).toBe(true);
    expect(RENDERS_INTERACTIVE.test('<a\n href="/">')).toBe(true);
    expect(RENDERS_INTERACTIVE.test('role="tab"')).toBe(true);
    expect(RENDERS_INTERACTIVE.test("tabIndex={0}")).toBe(true);
    expect(RENDERS_INTERACTIVE.test("<input/>")).toBe(true);
    expect(RENDERS_INTERACTIVE.test('<input type="hidden" />')).toBe(false);
    expect(RENDERS_INTERACTIVE.test("<Button>")).toBe(false);
  });

  it("styles focus-visible wherever an interactive element is rendered", () => {
    const offenders = missingFocusStyle().filter(
      (file) => !FOCUS_PENDING.includes(file),
    );
    expect(offenders, FOCUS_FIX).toEqual([]);
  });

  it("never grows the pending list", () => {
    expect(
      FOCUS_PENDING.length,
      "FOCUS_PENDING is a list of old gaps and cannot take a new file. Style focus-visible in the new file instead (see FOCUS_FIX).",
    ).toBeLessThanOrEqual(FOCUS_PENDING_CEILING);
    expect(
      new Set(FOCUS_PENDING).size,
      "FOCUS_PENDING lists a file twice.",
    ).toBe(FOCUS_PENDING.length);
  });

  it("drops a pending file once it has a focus style", () => {
    const missing = new Set(missingFocusStyle());
    expect(
      FOCUS_PENDING.filter((file) => !missing.has(file)),
      "Remove these files from FOCUS_PENDING in affordance-guards.test.tsx: they now style focus-visible.",
    ).toEqual([]);
  });
});
