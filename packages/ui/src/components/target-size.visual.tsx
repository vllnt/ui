import { expect } from "@playwright/experimental-ct-react";
import { test } from "../../playwright/ct";
import type { Locator, Page } from "playwright/test";

import {
  AdjacentCompositeControlsPreview,
  ChoiceBesideButtonPreview,
  FloatingActionWithFooterPreview,
  GroupedChoicesPreview,
  HitRowCascadePreview,
  OverlappingButtonsPreview,
  StandaloneCheckboxPreview,
  TargetSizePreview,
  WrappedActionsPreview,
} from "./target-size.visual.fixture";

/**
 * Spatial S4 (docs/foundations/SPATIAL.md §4.3, issue #849): with
 * `data-input` on the root, each measured atom accepts a press across at
 * least 24 px (pointer), 44 px (touch) or 60 px (spatial), while static
 * content and gaps keep their size. The hit area is measured the way a press
 * finds it, with `elementFromPoint`: the reach along both axes through the
 * centre, and every point on the edge of the centred square, must land on the
 * control or inside it. A grown area must never take a press from a
 * neighbour: every whole pixel of each control's visible box, one pixel in,
 * must land on that control, inside it, or fall through to an ancestor (a
 * rounded corner), never on another element, in every mode. Controls packed
 * closer than a touch target (lists, groups, a month of days, tags) keep the
 * pointer size. Text fields, the Select trigger, tabs and segments grow their
 * visible box instead, so theirs is the only box allowed to change.
 */

const MODES = { pointer: 24, spatial: 60, touch: 44 } as const;

test.afterEach(async ({ page }) => {
  const controls = page
    .getByRole("radio")
    .or(page.getByRole("checkbox"))
    .or(page.getByRole("button"));
  const blocked = await controls.evaluateAll((elements) =>
    elements
      .filter((element) => getComputedStyle(element).pointerEvents === "none")
      .map(
        (element) =>
          element.getAttribute("aria-label") ??
          (element.id || element.textContent?.trim() || element.tagName),
      ),
  );
  expect(blocked, "choice and button faces must accept pointer events").toEqual(
    [],
  );
});

type Mode = keyof typeof MODES;

type Box = { height: number; width: number; x: number; y: number };

type Target = {
  /**
   * A control that sits next to others (a list item, a star) keeps the
   * pointer size in every mode, so it must reach 24 px, never more.
   */
  dense?: true;
  /** The element a press lands on. */
  find: (page: Page) => Locator;
  /**
   * The control grows its visible box, not an invisible one, so its box is
   * left out of the check that visible boxes stay the same.
   */
  grows?: true;
  name: string;
};

const TARGETS: readonly Target[] = [
  { find: (page) => page.getByRole("switch"), name: "Switch" },
  {
    find: (page) => page.getByRole("link", { exact: true, name: "Standalone link" }),
    name: "Link default",
  },
  {
    find: (page) => page.getByRole("link", { name: "Small standalone link" }),
    name: "Link sm",
  },
  { find: (page) => page.getByRole("button", { name: "Undo" }), name: "Toast action" },
  {
    find: (page) => page.getByRole("searchbox", { name: "Search" }),
    grows: true,
    name: "Search",
  },
  {
    find: (page) => page.getByRole("button", { name: "Clear search" }),
    grows: true,
    name: "Search clear",
  },
  {
    find: (page) => page.getByLabel("Password", { exact: true }),
    grows: true,
    name: "Password",
  },
  { find: (page) => page.getByLabel("Date", { exact: true }), grows: true, name: "Date" },
  { find: (page) => page.getByLabel("Time", { exact: true }), grows: true, name: "Time" },
  {
    find: (page) => page.getByRole("slider").locator("xpath=.."),
    name: "Slider thumb",
  },
  ...[1, 2, 3, 4, 5].map((stars) => ({
    find: (page: Page) =>
      page.getByRole("radio", {
        exact: true,
        name: `${stars} star${stars === 1 ? "" : "s"}`,
      }),
    dense: true as const,
    name: `Rating star ${stars}`,
  })),
  {
    find: (page) => page.getByRole("button", { exact: true, name: "Small" }),
    name: "Button sm",
  },
  {
    find: (page) => page.getByRole("button", { exact: true, name: "Icon" }),
    name: "Button icon",
  },
  {
    find: (page) => page.getByRole("button", { exact: true, name: "Large" }),
    name: "Button lg",
  },
  {
    find: (page) => page.getByRole("button", { exact: true, name: "Toggle" }),
    name: "Toggle sm",
  },
  {
    find: (page) => page.getByRole("button", { name: "Floating action" }),
    name: "FloatingActionButton",
  },
  {
    find: (page) => page.getByRole("textbox", { name: "Text field" }),
    grows: true,
    name: "Input",
  },
  {
    find: (page) => page.getByRole("textbox", { name: "Notes" }),
    name: "Textarea",
  },
  {
    find: (page) => page.getByRole("combobox", { name: "Native select" }),
    grows: true,
    name: "NativeSelect",
  },
  {
    find: (page) => page.getByRole("combobox", { exact: true, name: "Select" }),
    grows: true,
    name: "Select trigger",
  },
  ...["All", "Open", "Closed"].map((tab) => ({
    find: (page: Page) => page.getByRole("tab", { exact: true, name: tab }),
    grows: true as const,
    name: `Tab ${tab}`,
  })),
  ...["Day", "Week", "Month"].map((period) => ({
    find: (page: Page) =>
      page.getByRole("radio", { exact: true, name: period }),
    grows: true as const,
    name: `Segment ${period}`,
  })),
  ...["Light", "Dark", "System"].map((theme) => ({
    find: (page: Page) => page.getByRole("radio", { exact: true, name: theme }),
    grows: true as const,
    name: `ThemeBar ${theme}`,
  })),
  {
    dense: true,
    find: (page) => page.getByRole("button", { exact: true, name: "Vue" }),
    name: "Tag",
  },
  {
    dense: true,
    find: (page) => page.getByRole("button", { name: "Remove Vue" }),
    name: "Tag remove",
  },
  {
    find: (page) => page.getByRole("link", { name: "Docs" }),
    // `h-control-xs`: 32 px, 44 px in touch and spatial.
    grows: true,
    name: "Link lg",
  },
];

/**
 * Sets the input mode and waits for the transitions it starts: a control
 * that grows its visible box (a segment with `transition-all`) animates to
 * its new size. Reading `offsetWidth` applies the new mode first, so those
 * transitions have started when the wait begins.
 */
async function setMode(page: Page, mode: Mode): Promise<void> {
  await page.evaluate(async (value) => {
    document.documentElement.dataset.input = value;
    void document.body.offsetWidth;
    await Promise.all(
      document
        .getAnimations()
        .filter((animation) => animation instanceof CSSTransition)
        .map((animation) => animation.finished),
    );
  }, mode);
}

/**
 * How far a press lands on `locator` across each axis through its centre, and
 * whether every point of the centred `minimum` x `minimum` square does.
 */
async function hitArea(
  locator: Locator,
  minimum: number,
): Promise<{ height: number; square: boolean; width: number }> {
  return locator.evaluate((element, side) => {
    const rect = element.getBoundingClientRect();
    const centre = {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    };
    const lands = (x: number, y: number) => {
      const hit = document.elementFromPoint(x, y);
      return hit !== null && (hit === element || element.contains(hit));
    };
    /** How far a press still lands on the element, going one way from the centre. */
    const reach = (dx: number, dy: number) => {
      let distance = 0;
      while (
        distance < 200 &&
        lands(centre.x + dx * (distance + 1), centre.y + dy * (distance + 1))
      ) {
        distance += 1;
      }
      return distance;
    };
    // One pixel inside the square's edge: where two neighbours' areas meet,
    // the browser may give the shared edge to either.
    const half = side / 2 - 1;
    const steps = Array.from({ length: side - 1 }, (_, index) => index - half);
    const square = steps.every((offset) => {
      const edges: Array<[number, number]> = [
        [centre.x + offset, centre.y - half],
        [centre.x + offset, centre.y + half],
        [centre.x - half, centre.y + offset],
        [centre.x + half, centre.y + offset],
      ];
      return edges.every(([x, y]) => lands(x, y));
    });
    return {
      height: reach(0, -1) + reach(0, 1) + 1,
      square,
      width: reach(-1, 0) + reach(1, 0) + 1,
    };
  }, minimum);
}

async function box(locator: Locator): Promise<Box> {
  const found = await locator.boundingBox();
  expect(found).not.toBeNull();
  return found ?? { height: 0, width: 0, x: 0, y: 0 };
}

type Edge = "top" | "right" | "bottom" | "left";

async function pressAt(page: Page, mode: Mode, x: number, y: number) {
  if (mode === "touch") {
    await page.touchscreen.tap(x, y);
  } else {
    await page.mouse.click(x, y);
  }
}

async function pressChoiceEdge(
  page: Page,
  control: Locator,
  mode: Mode,
  edge: Edge,
  inset: number,
  target = control,
) {
  const rect = await box(target);
  const centerX = rect.x + rect.width / 2;
  const centerY = rect.y + rect.height / 2;
  const { x, y } = {
    bottom: { x: centerX, y: rect.y + rect.height - inset },
    left: { x: rect.x + inset, y: centerY },
    right: { x: rect.x + rect.width - inset, y: centerY },
    top: { x: centerX, y: rect.y + inset },
  }[edge];

  // A press on the associated label is also valid, including when the label
  // renders an inner span. A wrapper, sibling, or the wrong label is a miss.
  const lands = await control.evaluate(
    (element, point) => {
      element.removeAttribute("data-test-clicked");
      element.addEventListener(
        "click",
        () => element.setAttribute("data-test-clicked", ""),
        { once: true },
      );
      const hit = document.elementFromPoint(point.x, point.y);
      return element.contains(hit) || hit?.closest("label")?.control === element;
    },
    { x, y },
  );
  const name = (await control.getAttribute("value")) ?? "Action";
  expect.soft(lands, `${name}, ${edge} edge, ${inset}px inset`).toBe(true);
  if (!lands) return;

  const toggle =
    (await control.getAttribute("role")) === "checkbox"
      ? "aria-checked"
      : "aria-pressed";
  const before = await control.getAttribute(toggle);
  await pressAt(page, mode, x, y);
  await expect(control).toHaveAttribute("data-test-clicked", "");
  if (before === null) {
    await expect(control).toBeChecked();
  } else {
    await expect(control).toHaveAttribute(
      toggle,
      before === "true" ? "false" : "true",
    );
  }
}

const CHOICE_LAYOUTS = [
  { layout: "horizontal", edges: ["right", "left"] },
  { layout: "vertical", edges: ["bottom", "top"] },
  { layout: "nested-first", edges: ["top", "bottom"] },
  { layout: "nested-last", edges: ["bottom", "top"] },
  { layout: "button-first", edges: ["left", "right"] },
  { layout: "button-last", edges: ["right", "left"] },
] as const;

for (const mode of Object.keys(MODES) as Mode[]) {
  test.describe(`${mode} choice targets`, () => {
    test.use({ hasTouch: mode === "touch" });

    for (const kind of ["checkbox", "radio"] as const) {
      for (const { layout, edges } of CHOICE_LAYOUTS) {
        test(`${kind} ${layout} keeps label and neighbour presses`, async ({
          mount,
          page,
        }) => {
          const group = await mount(
            <GroupedChoicesPreview kind={kind} layout={layout} />,
          );
          await setMode(page, mode);
          const first = page.getByRole(kind, { name: "First", exact: true });
          const besideButton =
            layout === "button-first" || layout === "button-last";
          const neighbour = besideButton
            ? page.getByRole("button", { name: "Action" })
            : page.getByRole(kind, { name: "Second", exact: true });

          await pressChoiceEdge(page, first, mode, "right", -2);
          if (!besideButton) {
            await pressChoiceEdge(page, neighbour, mode, "right", -2);
          }
          // Probe both visible edges, even when a later sibling paints over
          // an earlier sibling's extended target.
          await pressChoiceEdge(page, first, mode, edges[0], 2);
          await pressChoiceEdge(page, neighbour, mode, edges[1], 2);
          if (layout === "horizontal") {
            const label = group.locator("label").filter({ hasText: "First" });
            await pressChoiceEdge(page, first, mode, "right", 2, label);
          }
          expect(await stolenPoints(group)).toEqual([]);
        });
      }

      test(`${kind} reserves a ${MODES[mode]}px target within its group`, async ({
        mount,
        page,
      }) => {
        await mount(
          <GroupedChoicesPreview kind={kind} layout="vertical" tight={false} />,
        );
        await setMode(page, mode);
        if (kind === "radio") {
          await expect(
            page.getByRole("radiogroup", { name: "Choice group" }),
          ).toHaveAttribute("data-testid", "choice-group");
        }
        for (const name of ["First", "Second"]) {
          const choice = page.getByRole(kind, { name, exact: true });
          expect(await hitArea(choice, MODES[mode])).toMatchObject({
            square: true,
          });
        }
      });
    }

    test("a standalone checkbox reaches its target and the label-side gap", async ({
      mount,
      page,
    }) => {
      await mount(<StandaloneCheckboxPreview />);
      await setMode(page, mode);
      const checkbox = page.getByRole("checkbox", { name: "Standalone" });
      await pressChoiceEdge(page, checkbox, mode, "right", -2);
      expect(await hitArea(checkbox, MODES[mode])).toMatchObject({ square: true });
    });
  });
}

for (const mode of ["touch", "spatial"] as const) {
  test.describe(`${mode} reserved choice targets`, () => {
    test.use({ deviceScaleFactor: 2, hasTouch: mode === "touch" });

    for (const kind of ["checkbox", "radio"] as const) {
      for (const labelSide of ["left", "right"] as const) {
        test(`${kind} beside a Button with its label on the ${labelSide}`, async ({
          mount,
          page,
        }) => {
          const row = await mount(
            <ChoiceBesideButtonPreview kind={kind} labelSide={labelSide} />,
          );
          await setMode(page, mode);
          const choice = row.getByRole(kind, { name: "Choice" });
          const action = row.getByRole("button", { name: "Action" });
          const actionBox = await box(action);
          const actionEdge =
            actionBox.x + (labelSide === "right" ? actionBox.width : 0);
          expect(actionEdge % 1).toBe(0.5);
          const choiceEdge = labelSide === "right" ? "left" : "right";
          const glyph = await box(choice);
          for (const edge of ["right", "left", "top", "bottom"] as const) {
            const dimension =
              edge === "left" || edge === "right" ? "width" : "height";
            const extension = (MODES[mode] - glyph[dimension]) / 2;
            const inset = edge === choiceEdge ? 0.5 : 2;
            await pressChoiceEdge(page, choice, mode, edge, inset - extension);
          }
          expect(await hitArea(choice, MODES[mode])).toMatchObject({
            square: true,
          });
          await expect(action).toHaveAttribute("aria-pressed", "false");
          await pressChoiceEdge(page, action, mode, labelSide, 0.5);
        });
      }
    }
  });
}

for (const mode of Object.keys(MODES) as Mode[]) {
  for (const scale of [1, 2]) {
    // A fractional boundary puts the 0.5px inset on a whole CSS pixel for taps.
    const fractional = scale === 2 || mode === "touch";
    test.describe(`${mode} neighbouring action faces at ${scale}×`, () => {
      test.use({
        deviceScaleFactor: scale,
        hasTouch: mode === "touch",
      });

      for (const actionKind of ["wrapped", "shimmer", "shiny", "magnetic"] as const) {
        for (const kind of ["checkbox", "radio"] as const) {
          for (const labelSide of ["left", "right"] as const) {
            const order = labelSide === "right" ? "before" : "after";
            test(`${actionKind} ${order} ${kind}`, async ({ mount, page }) => {
              // Measure a stationary face when exercising MagneticButton.
              await page.emulateMedia({ reducedMotion: "reduce" });
              const row = await mount(
                <ChoiceBesideButtonPreview
                  actionKind={actionKind}
                  fractional={fractional}
                  kind={kind}
                  labelSide={labelSide}
                />,
              );
              await setMode(page, mode);
              const action = row.getByRole("button", { name: "Action" });
              const choice = row.getByRole(kind, { name: "Choice" });
              const actionBox = await box(action);
              const actionEdge =
                actionBox.x + (order === "before" ? actionBox.width : 0);
              expect(actionEdge % 1).toBe(fractional ? 0.5 : 0);
              await pressChoiceEdge(page, action, mode, labelSide, 0.5);
              await pressChoiceEdge(page, choice, mode, labelSide, -1, action);
              if (mode !== "pointer") {
                expect(await hitArea(choice, MODES[mode])).toMatchObject({
                  square: true,
                });
              }
            });
          }
        }
      }
    });
  }
}

const FACE_PRIORITY_CASES = [
  { order: "after", variant: "small magnetic" },
  { order: "before", variant: "small magnetic" },
  { order: "after", variant: "magnetic in a hit row" },
  { order: "before", variant: "magnetic in a hit row" },
  { order: "before", variant: "isolated wrapper" },
  { order: "before", variant: "unmarked button" },
  { order: "before", variant: "one-sided border" },
] as const;

test.describe("foreground button click priority at 2×", () => {
  test.use({ deviceScaleFactor: 2 });

  for (const layout of [
    "unrelated choice section",
    "adjacent choice",
    "hit row",
    "wrapped action",
    "separate overlay section",
  ] as const) {
    test(`the foreground button receives the click (${layout})`, async ({
      mount,
      page,
    }) => {
      const preview = await mount(
        <OverlappingButtonsPreview layout={layout} />,
      );
      await setMode(page, "pointer");
      const foreground = preview.getByRole("button", { name: "Foreground" });
      const background = preview.getByRole("button", { name: "Background" });
      const { height, width, x, y } = await box(foreground);
      const center = { x: x + width / 2, y: y + height / 2 };
      const behind = await box(background);
      expect(center.x).toBeGreaterThan(behind.x);
      expect(center.x).toBeLessThan(behind.x + behind.width);
      expect(center.y).toBeGreaterThan(behind.y);
      expect(center.y).toBeLessThan(behind.y + behind.height);

      await expect(foreground).toHaveAttribute("aria-pressed", "false");
      await expect(background).toHaveAttribute("aria-pressed", "false");
      await page.mouse.click(center.x, center.y);
      await expect(foreground).toHaveAttribute("aria-pressed", "true");
      await expect(background).toHaveAttribute("aria-pressed", "false");
    });
  }
});

for (const mode of Object.keys(MODES) as Mode[]) {
  test.describe(`${mode} adjacent faces across choice wrappers at 2×`, () => {
    test.use({ deviceScaleFactor: 2, hasTouch: mode === "touch" });

    for (const choiceWrapper of ["nested hit row", "isolated wrapper"] as const) {
      const cases = ["left", "right", "hidden separator", "4 px border"] as const;
      for (const variant of cases) {
        const labelSide = variant === "left" ? "left" : "right";
        const order = labelSide === "right" ? "before" : "after";
        const knownVariant = variant !== "left" && variant !== "right";
        if (knownVariant && mode !== "pointer") continue;
        const description = knownVariant ? ` and ${variant}` : "";
        test(`Button ${order} checkbox with ${choiceWrapper}${description}`, async ({
          mount,
          page,
        }) => {
          const row = await mount(
            <ChoiceBesideButtonPreview
              actionBorder={variant === "4 px border"}
              actionKind="wrapped"
              choiceWrapper={choiceWrapper}
              fractional={false}
              hiddenSeparator={variant === "hidden separator"}
              kind="checkbox"
              labelSide={labelSide}
            />,
          );
          await setMode(page, mode);
          await expect(
            page.locator("[data-hit-row] [data-hit-row]"),
          ).toHaveCount(choiceWrapper === "nested hit row" ? 1 : 0);
          const action = row.getByRole("button", { name: "Action" });
          const choice = row.getByRole("checkbox", { name: "Choice" });
          if (variant === "4 px border") {
            await expect(action).toHaveCSS("border-right-width", "4px");
          }
          if (variant === "hidden separator") {
            await expect(
              row.locator('input[type="hidden"][name="context"]'),
            ).toHaveCount(1);
          }

          if (!knownVariant) {
            const group = row.getByRole("group");
            await group.evaluate((element) => {
              element.style.gap = "80px";
            });
            for (const control of [action, choice]) {
              expect(await hitArea(control, MODES[mode])).toMatchObject({
                square: true,
              });
            }
            await group.evaluate((element) => {
              element.style.removeProperty("gap");
            });

            const choiceFace = await box(choice);
            const choiceX = labelSide === "right" ? 2 : choiceFace.width - 2;
            const pressChoice = () =>
              pressAt(
                page,
                mode,
                choiceFace.x + choiceX,
                choiceFace.y + choiceFace.height / 2,
              );
            await pressChoice();
            await expect(choice).toBeChecked();
            await pressChoice();
          }

          await expect(action).toHaveAttribute("aria-pressed", "false");
          await expect(choice).not.toBeChecked();

          const buttonFace = await box(action);
          const buttonX = labelSide === "right" ? buttonFace.width - 2 : 2;
          await pressAt(
            page,
            mode,
            buttonFace.x + buttonX,
            buttonFace.y + buttonFace.height / 2,
          );
          const result = await Promise.all([
            action.getAttribute("aria-pressed"),
            choice.getAttribute("aria-checked"),
          ]);
          // Track the edge steal in https://github.com/vllnt/ui/issues/1213
          // and its border/hidden field variants in https://github.com/vllnt/ui/issues/1218.
          test.fail(
            mode === "pointer" && order === "before",
            "The Checkbox extension takes the Button edge click",
          );
          expect(result, "[Button pressed, Checkbox checked]").toEqual([
            "true",
            "false",
          ]);
        });
      }
    }
  });
}

test.describe("choice extensions after a layout change at 2×", () => {
  test.use({ deviceScaleFactor: 2 });

  for (const kind of ["checkbox", "radio"] as const) {
    for (const change of [
      "ancestor gap",
      "gap transition",
      "hidden Button",
    ] as const) {
      test(`${kind} keeps its full target after ${change}`, async ({
        mount,
        page,
      }) => {
        const row = await mount(
          <ChoiceBesideButtonPreview
            actionKind="wrapped"
            choiceWrapper="isolated wrapper"
            fractional={false}
            kind={kind}
            labelSide="right"
          />,
        );
        await setMode(page, "pointer");
        const action = row.getByRole("button", {
          includeHidden: true,
          name: "Action",
        });
        const choice = row.getByRole(kind, { name: "Choice" });
        const before = await box(choice);
        const button = await box(action);
        expect(before.x - button.x - button.width).toBeLessThan(4);

        if (change === "hidden Button") {
          await action.evaluate((element) => {
            element.style.visibility = "hidden";
          });
          await expect(action).toBeHidden();
          expect(await box(choice)).toEqual(before);
        } else {
          const group = row.getByRole(
            kind === "checkbox" ? "group" : "radiogroup",
          );
          await page.addStyleTag({
            content: `
              .wide-choice-gap :is([role=group], [role=radiogroup]) {
                column-gap: 80px;
              }
            `,
          });
          if (change === "gap transition") {
            await group.evaluate((element) => {
              element.style.transition = "column-gap 150ms linear";
            });
          }
          await page.locator("html").evaluate((root) => {
            root.classList.add("wide-choice-gap");
          });
          await expect(group).toHaveCSS("column-gap", "80px");
          expect(await box(action)).toEqual(button);
        }

        const after = await box(choice);
        expect(after).toMatchObject({
          height: before.height,
          width: before.width,
        });
        const minimum = MODES.pointer;
        expect(await hitArea(choice, minimum)).toMatchObject({ square: true });
        await expect(choice).not.toBeChecked();
        await pressAt(
          page,
          "pointer",
          after.x + (after.width - minimum) / 2 + 1,
          after.y + after.height / 2,
        );
        await expect(choice).toBeChecked();
        await expect(action).toHaveAttribute("aria-pressed", "false");
      });
    }
  }
});

for (const mode of Object.keys(MODES) as Mode[]) {
  test.describe(`${mode} composite control faces`, () => {
    test.use({ hasTouch: mode === "touch" });

    test("NumberInput keeps clicks on the field and both steppers", async ({
      mount,
      page,
    }) => {
      const preview = await mount(<AdjacentCompositeControlsPreview />);
      await setMode(page, mode);
      const field = preview.getByRole("spinbutton", { name: "Quantity" });
      const decrease = preview.getByRole("button", { name: "Decrease" });
      const increase = preview.getByRole("button", { name: "Increase" });

      const rect = await box(field);
      await pressAt(page, mode, rect.x + 2, rect.y + rect.height / 2);
      await expect(field).toBeFocused();
      await expect(field).toHaveValue("3");
      await pressAt(
        page,
        mode,
        rect.x + rect.width - 2,
        rect.y + rect.height / 2,
      );
      await expect(field).toBeFocused();
      await expect(field).toHaveValue("3");

      const left = await box(decrease);
      await pressAt(
        page,
        mode,
        left.x + left.width - 2,
        left.y + left.height / 2,
      );
      await expect(field).toHaveValue("2");
      const right = await box(increase);
      await pressAt(page, mode, right.x + 2, right.y + right.height / 2);
      await expect(field).toHaveValue("3");
    });

    test("ZoomHUD keeps clicks on all three button faces", async ({
      mount,
      page,
    }) => {
      const preview = await mount(<AdjacentCompositeControlsPreview />);
      await setMode(page, mode);
      const edges = [
        { name: "Zoom out", side: "right", zoom: "75%" },
        { name: "Zoom in", side: "left", zoom: "100%" },
        { name: "Zoom in", side: "right", zoom: "125%" },
        { name: "Reset zoom", side: "left", zoom: "100%" },
      ];

      for (const { name, side, zoom } of edges) {
        const rect = await box(preview.getByRole("button", { name }));
        const x = rect.x + (side === "right" ? rect.width - 2 : 2);
        await pressAt(page, mode, x, rect.y + rect.height / 2);
        await expect(preview.getByText(zoom, { exact: true })).toBeVisible();
      }
    });
  });
}

for (const { order, variant } of FACE_PRIORITY_CASES) {
  test(`pointer face priority for ${variant} ${order} checkbox`, async ({
    mount,
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    const magnetic =
      variant.startsWith("magnetic") || variant === "small magnetic";
    const row = await mount(
      <ChoiceBesideButtonPreview
        actionKind={magnetic ? "magnetic" : "wrapped"}
        fractional={false}
        kind="checkbox"
        labelSide={order === "before" ? "right" : "left"}
      />,
    );
    await setMode(page, "pointer");
    const action = row.getByRole("button", { name: "Action" });
    const choice = row.getByRole("checkbox", { name: "Choice" });
    await action.evaluate((element, probe) => {
      switch (probe) {
        case "small magnetic":
          element.style.width = "16px";
          break;
        case "magnetic in a hit row":
          element.parentElement?.setAttribute("data-hit-row", "");
          break;
        case "isolated wrapper":
          element.parentElement?.style.setProperty("isolation", "isolate");
          break;
        case "unmarked button":
          element.classList.remove("ui-hit-area");
          break;
        case "one-sided border":
          element.style.borderRight = "8px solid currentcolor";
          element.style.borderLeftWidth = "0";
          break;
      }
    }, variant);

    const choiceShouldActivate = variant === "small magnetic";
    const direction = order === "before" ? 1 : -1;
    const rect = await box(action);
    const edge = direction === 1 ? rect.x + rect.width : rect.x;
    await page.mouse.click(
      edge + direction * (choiceShouldActivate ? 2 : -2),
      rect.y + rect.height / 2,
    );
    await expect(action).toHaveAttribute(
      "aria-pressed",
      String(!choiceShouldActivate),
    );
    await expect(choice).toHaveAttribute(
      "aria-checked",
      String(choiceShouldActivate),
    );
  });
}

/** What must not move: static content, a gap, and each control's visible box. */
async function layout(page: Page): Promise<Record<string, Box | number>> {
  const one = await box(page.getByRole("button", { exact: true, name: "One" }));
  const two = await box(page.getByRole("button", { exact: true, name: "Two" }));
  const visible: Record<string, Box> = {};
  for (const target of TARGETS) {
    if (!target.grows) {
      visible[target.name] = await box(target.find(page));
    }
  }
  return {
    controls: await box(page.getByTestId("controls-grid")),
    gap: two.x - (one.x + one.width),
    gapRow: await box(page.getByTestId("gap")),
    one,
    static: await box(page.getByTestId("static")),
    two,
    ...visible,
  };
}

/** The controls whose visible box the check walks. */
const CONTROLS =
  "a[href], button, input, select, textarea, [role=checkbox], [role=gridcell], [role=radio], [role=switch], [role=tab]";

/**
 * Each control, inside the preview, whose visible box loses points to an
 * element that is neither the control, inside it, nor around it, as
 * "name: lost of total".
 */
async function stolenPoints(preview: Locator): Promise<string[]> {
  return preview.evaluate((root, selector) => {
    const losses: string[] = [];
    for (const control of root.querySelectorAll<HTMLElement>(selector)) {
      const rect = control.getBoundingClientRect();
      if (rect.width < 4 || rect.height < 4) continue;
      // The field's own trailing action intentionally occupies part of it.
      const trailingAction =
        control instanceof HTMLInputElement
          ? control.parentElement?.querySelector(":scope > button")
          : null;
      let lost = 0;
      let total = 0;
      // Whole pixels inside the box, one in from each edge.
      const bottom = Math.floor(rect.bottom) - 1;
      const right = Math.floor(rect.right) - 1;
      for (let y = Math.ceil(rect.top) + 1; y < bottom; y += 1) {
        for (let x = Math.ceil(rect.left) + 1; x < right; x += 1) {
          total += 1;
          const hit = document.elementFromPoint(x + 0.5, y + 0.5);
          if (
            hit &&
            !control.contains(hit) &&
            !hit.contains(control) &&
            !trailingAction?.contains(hit)
          ) {
            lost += 1;
          }
        }
      }
      if (lost > 0) {
        const name =
          control.getAttribute("aria-label") ??
          `${control.getAttribute("role") ?? control.tagName.toLowerCase()} "${control.textContent?.trim().slice(0, 12) ?? ""}"`;
        losses.push(`${name}: ${lost} of ${total}`);
      }
    }
    return losses;
  }, CONTROLS);
}

test.use({ viewport: { height: 2000, width: 1280 } });

async function shortTargets(page: Page, minimum: number): Promise<string[]> {
  const short: string[] = [];
  for (const target of TARGETS) {
    const least = target.dense ? MODES.pointer : minimum;
    const area = await hitArea(target.find(page), least);
    if (!area.square || area.width < least || area.height < least) {
      short.push(`${target.name}: ${area.width} x ${area.height}`);
    }
  }
  return short;
}

for (const [mode, minimum] of Object.entries(MODES) as [Mode, number][]) {
  test(`adopted atoms have a hit area of at least ${minimum} px (24 px when dense) with data-input="${mode}"`, async ({
    mount,
    page,
  }) => {
    await mount(<TargetSizePreview />);
    await setMode(page, mode);
    expect(
      await shortTargets(page, minimum),
      "hit areas under the mode's size",
    ).toEqual([]);
  });
}

test.describe("under a coarse pointer", () => {
  test.use({ hasTouch: true, isMobile: true });

  test("adopted atoms use touch targets with no data-input", async ({
    mount,
    page,
  }) => {
    await mount(<TargetSizePreview />);
    expect(
      await page.evaluate(() => matchMedia("(pointer: coarse)").matches),
    ).toBe(true);
    await expect(page.locator("html")).not.toHaveAttribute("data-input");
    expect(await shortTargets(page, MODES.touch)).toEqual([]);
    expect((await box(page.getByRole("link", { name: "Docs" }))).height).toBe(
      44,
    );
    const touch = await layout(page);
    await setMode(page, "pointer");
    expect(await layout(page)).toEqual(touch);
    expect((await box(page.getByRole("link", { name: "Docs" }))).height).toBe(
      32,
    );
  });

  for (const [value, height] of [
    ["foo", 44],
    ["pointer", 36],
    ["spatial", 60],
  ] as const) {
    test(`a button's hit area is ${height} px with data-input="${value}"`, async ({
      mount,
      page,
    }) => {
      await mount(<TargetSizePreview />);
      await page.evaluate((input) => {
        document.documentElement.dataset.input = input;
      }, value);
      const area = await hitArea(
        page.getByRole("button", { exact: true, name: "Small" }),
        MODES.touch,
      );
      expect(area.height).toBe(height);
    });
  }
});

for (const mode of Object.keys(MODES) as Mode[]) {
  test(`no control loses its visible box to a neighbour with data-input="${mode}"`, async ({
    mount,
    page,
  }) => {
    // The walk asks for every pixel of a month of days, slow on a busy machine.
    test.setTimeout(120_000);
    await mount(<TargetSizePreview />);
    await setMode(page, mode);
    expect(
      await stolenPoints(page.getByTestId("preview")),
      "points taken by another element",
    ).toEqual([]);
  });
}

test("a control without a hit area of its own fails the measure", async ({
  mount,
  page,
}) => {
  await mount(<TargetSizePreview />);
  await setMode(page, "pointer");
  const area = await hitArea(page.getByTestId("planted"), MODES.pointer);
  expect(area).toEqual({ height: 16, square: false, width: 16 });
});

test("static content, gaps and visible boxes are the same in every mode", async ({
  mount,
  page,
}) => {
  await mount(<TargetSizePreview />);
  await expect(page.locator("html")).not.toHaveAttribute("data-input");
  expect(
    await hitArea(
      page.getByRole("button", { exact: true, name: "Small" }),
      MODES.pointer,
    ),
  ).toMatchObject({ height: 36, square: true });
  const automatic = await layout(page);
  await setMode(page, "pointer");
  const pointer = await layout(page);
  expect(pointer).toEqual(automatic);
  for (const mode of ["touch", "spatial"] as const) {
    await setMode(page, mode);
    expect(await layout(page), mode).toEqual(pointer);
  }
});

/**
 * A control that grows its visible box keeps its mouse size: with
 * `data-input="pointer"`, each growing target is as tall as it is on main
 * (measured on main; Visual Diff runs with a mouse, so any change is a
 * regression).
 */
const POINTER_HEIGHTS: Record<string, number> = {
  Date: 40,
  Input: 40,
  Password: 40,
  Search: 40,
  "Search clear": 24,
  Time: 40,
  "Link lg": 32,
  NativeSelect: 40,
  "Segment Day": 32,
  "Segment Month": 32,
  "Segment Week": 32,
  "Select trigger": 40,
  "Tab All": 38,
  "Tab Closed": 38,
  "Tab Open": 38,
  "ThemeBar Dark": 36,
  "ThemeBar Light": 36,
  "ThemeBar System": 36,
};

test("controls that grow keep their mouse size", async ({ mount, page }) => {
  await mount(<TargetSizePreview />);
  await setMode(page, "pointer");
  const heights: Record<string, number> = {};
  for (const target of TARGETS) {
    if (target.grows) {
      heights[target.name] = (await box(target.find(page))).height;
    }
  }
  expect(heights).toEqual(POINTER_HEIGHTS);
});

/** Checks the last visible pixels before the adjacent expanded target. */
async function reachesBottomEdge(control: Locator): Promise<boolean> {
  return control.evaluate((element) => {
    const { bottom, left, width } = element.getBoundingClientRect();
    return element.contains(
      document.elementFromPoint(left + width / 2, bottom - 2),
    );
  });
}

test("a nested fixed decoration leaves hit protection in place", async ({
  mount,
  page,
}) => {
  await mount(<WrappedActionsPreview />);
  await setMode(page, "spatial");
  const row = page.locator("[data-hit-row]");
  const link = page.getByRole("link", { name: "Earlier action" });
  expect(await reachesBottomEdge(link)).toBe(true);
  await row.evaluate((element) => {
    const aside = document.createElement("aside");
    const decoration = document.createElement("span");
    decoration.className = "fixed";
    aside.append(decoration);
    element.append(aside);
  });
  expect(await reachesBottomEdge(link)).toBe(true);
});

function afterZIndex(locator: Locator): Promise<string> {
  return locator.evaluate(
    (element) => getComputedStyle(element, "::after").zIndex,
  );
}

test("hit rows let the consumer isolation utility win", async ({
  mount,
  page,
}) => {
  await mount(<HitRowCascadePreview />);
  const button = page.getByRole("button", { name: "Utility override" });
  await expect(button.locator("..")).toHaveCSS("isolation", "auto");
});

test("hit rows let the consumer pseudo-element utility win", async ({
  mount,
  page,
}) => {
  await mount(<HitRowCascadePreview />);
  const button = page.getByRole("button", { name: "Utility override" });
  expect(await afterZIndex(button)).toBe("10");
});

test("hit rows let later authored classes win", async ({ mount, page }) => {
  await mount(<HitRowCascadePreview />);
  await page.addStyleTag({
    content: ".consumer-row { isolation: auto } .consumer-hit::after { z-index: 20 }",
  });
  const button = page.getByRole("button", { name: "Authored override" });
  expect([
    await button
      .locator("..")
      .evaluate((element) => getComputedStyle(element).isolation),
    await afterZIndex(button),
  ]).toEqual(["auto", "20"]);
});

test("only the library marker changes pseudo-element stacking in a hit row", async ({
  mount,
  page,
}) => {
  await mount(<HitRowCascadePreview />);
  const decoration = page.getByText("Consumer decoration");
  expect(await afterZIndex(decoration)).toBe("10");
  const button = page.getByRole("button", { name: "Library hit area" });
  await expect(button.locator("..")).toHaveCSS("isolation", "isolate");
  expect(await afterZIndex(button)).toBe("-1");
});

test("hit-area controls leave an unmarked row's stacking alone", async ({
  mount,
  page,
}) => {
  await mount(<HitRowCascadePreview />);
  const button = page.getByRole("button", { name: "Unmarked row" });
  await expect(button.locator("..")).toHaveCSS("isolation", "auto");
});

const OVERLAY_POSITIONS = ["fixed", "sticky", "absolute"] as const;

for (const mode of Object.keys(MODES) as Mode[]) {
  test(`the floating action button stays above the footer with data-input="${mode}"`, async ({
    mount,
    page,
  }) => {
    await mount(<FloatingActionWithFooterPreview />);
    await setMode(page, mode);
    const fab = page.getByRole("button", { name: "Floating action" });
    const button = await box(fab);
    const footer = await box(page.getByRole("contentinfo"));
    expect(button.y).toBeGreaterThan(footer.y);
    expect(button.y + button.height).toBeLessThan(footer.y + footer.height);
    await expect(fab).toHaveCSS("z-index", "40");
    expect(
      await fab.evaluate((element) => {
        const { height, width, x, y } = element.getBoundingClientRect();
        return element.contains(
          document.elementFromPoint(x + width / 2, y + height / 2),
        );
      }),
    ).toBe(true);
    expect(await hitArea(fab, MODES[mode])).toMatchObject({ square: true });
  });

  for (const position of OVERLAY_POSITIONS) {
    test(`inline ${position} stays above the footer with data-input="${mode}"`, async ({
      mount,
      page,
    }) => {
      await mount(<FloatingActionWithFooterPreview />);
      await setMode(page, mode);
      const fab = page.getByRole("button", { name: "Floating action" });
      await fab.evaluate((element, value) => {
        element.classList.remove("fixed");
        element.style.position = value;
        if (value === "sticky") {
          element.style.inset = "auto";
          const host = element.parentElement;
          if (host) host.style.cssText = "position:absolute;bottom:16px;right:16px";
        }
      }, position);
      const footer = await box(page.getByRole("contentinfo"));
      const button = await box(fab);
      expect(button.y + button.height / 2).toBeGreaterThan(footer.y);
      expect(button.y + button.height / 2).toBeLessThan(footer.y + footer.height);
      await expect(fab).toHaveCSS("position", position);
      await expect(fab).toHaveCSS("z-index", "40");
      expect(await hitArea(fab, MODES[mode])).toMatchObject({ square: true });
    });
  }
}
