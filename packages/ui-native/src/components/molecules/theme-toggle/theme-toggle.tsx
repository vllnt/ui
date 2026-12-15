"use client";

import { type Ref, useRef, useState } from "react";

import type { View } from "react-native";

import { announce } from "../../../primitives/accessibility";
import { useMergedReferences } from "../../../primitives/merge-references";
import {
  controllableOptions,
  useControllableState,
} from "../../../primitives/use-controllable-state";
import type { ThemeSelection } from "../../../theme/theme-provider";
import { Button } from "../../atoms/button/button";
import {
  DropdownMenu,
  type DropdownMenuItem,
} from "../../atoms/dropdown-menu/dropdown-menu";

/**
 * Props for the native ThemeToggle. The `dict` is the object the web
 * ThemeToggle takes, so one dictionary serves both.
 */
export type ThemeToggleProps = {
  /** Label of the menu's cancel button. Defaults to "Cancel". */
  readonly cancelLabel?: string;
  /** The choice before the app sets one. Defaults to `system`. */
  readonly defaultValue?: ThemeSelection;
  readonly dict: {
    readonly theme: {
      readonly dark: string;
      readonly light: string;
      readonly system: string;
      readonly toggle_theme: string;
    };
  };
  /**
   * Called with the chosen `light`, `dark` or `system`. Pass it on to the
   * `colorScheme` of `ThemeProvider`.
   */
  readonly onValueChange?: (value: ThemeSelection) => void;
  readonly ref?: Ref<View>;
  /** The chosen theme, for a toggle the app controls. */
  readonly value?: ThemeSelection;
};

const CHOICES = ["light", "dark", "system"] as const;

/**
 * The sun and the gear end in U+FE0E, so iOS draws them as text in the button's
 * color, not as color emoji. The moon has no emoji form.
 */
const GLYPHS: Readonly<Record<ThemeSelection, string>> = {
  dark: "☾",
  light: "☀︎",
  system: "⚙︎",
};

function isChoice(value: string): value is ThemeSelection {
  const names: readonly string[] = CHOICES;
  return names.includes(value);
}

/**
 * Theme chooser, the native twin of web `ThemeToggle`: an icon button that
 * shows the chosen theme and opens a menu of Light, Dark and System. Native has
 * no theme store like web `next-themes`, so the app owns the choice: hold it in
 * state, pass it as `value` and `ThemeProvider`'s `colorScheme`, and update both
 * from `onValueChange`.
 *
 * The button is at least 44 pt square and speaks the chosen theme as its value.
 * When the user picks another theme, a screen reader announces its name. A
 * value the app sets, such as a saved theme it loads after the first render,
 * stays silent.
 *
 * @example
 * ```tsx
 * const [scheme, setScheme] = useState<ThemeSelection>("system");
 * <ThemeProvider colorScheme={scheme}>
 *   <ThemeToggle dict={dict} onValueChange={setScheme} value={scheme} />
 * </ThemeProvider>
 * ```
 */
function ThemeToggle({
  cancelLabel = "Cancel",
  defaultValue = "system",
  dict,
  onValueChange,
  ref,
  value,
}: ThemeToggleProps) {
  const [selection, setSelection] = useControllableState(
    controllableOptions(value, defaultValue, onValueChange),
  );
  const [open, setOpen] = useState(false);
  const anchor = useRef<View>(null);
  const buttonRef = useMergedReferences(anchor, ref);
  const labels = dict.theme;
  const items: DropdownMenuItem[] = [
    {
      id: "theme",
      items: CHOICES.map((choice) => ({ id: choice, label: labels[choice] })),
      kind: "radio-group",
      onValueChange: (next) => {
        if (!isChoice(next) || next === selection) return;
        setSelection(next);
        announce(labels[next]);
      },
      value: selection,
    },
  ];

  return (
    <>
      <Button
        accessibilityLabel={labels.toggle_theme}
        accessibilityState={{ expanded: open }}
        accessibilityValue={{ text: labels[selection] }}
        onPress={() => {
          setOpen(true);
        }}
        ref={buttonRef}
        size="icon"
        variant="outline"
      >
        {GLYPHS[selection]}
      </Button>
      <DropdownMenu
        anchorRef={anchor}
        cancelLabel={cancelLabel}
        items={items}
        label={labels.toggle_theme}
        onOpenChange={setOpen}
        open={open}
      />
    </>
  );
}
ThemeToggle.displayName = "ThemeToggle";

export { ThemeToggle };
