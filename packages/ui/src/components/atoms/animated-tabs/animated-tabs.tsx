"use client";

import * as React from "react";

import { FOCUS_RING } from "../../../lib/focus-ring";
import { named } from "../../../lib/named";
import { moveRovingFocus } from "../../../lib/roving-focus";
import { useControllableState } from "../../../lib/use-controllable-state";
import { cn } from "../../../lib/utils";

/** A single tab descriptor. */
export type AnimatedTab = {
  /** Visible label. */
  label: string;
  /** Stable identifier for the tab. */
  value: string;
};

/** Props for {@link AnimatedTabs}. */
export type AnimatedTabsProps = React.ComponentPropsWithoutRef<"div"> & {
  /** Initially active tab value. Defaults to the first tab. */
  defaultValue?: string;
  /** Called with the new value when the active tab changes. */
  onValueChange?: (value: string) => void;
  /** Tabs rendered in order. */
  tabs: AnimatedTab[];
  /** Active tab value. Pair it with `onValueChange` to control the tabs. */
  value?: string;
};

type IndicatorStyle = {
  left: number;
  width: number;
};

function indicatorPosition(button: HTMLButtonElement | null): IndicatorStyle {
  if (button === null) {
    return { left: 0, width: 0 };
  }

  return { left: button.offsetLeft, width: button.offsetWidth };
}

/** Where the pill sits: under the active tab's button, measured after each change. */
function useIndicator(
  buttons: React.RefObject<Map<string, HTMLButtonElement>>,
  active: string | undefined,
): IndicatorStyle {
  const [indicator, setIndicator] = React.useState<IndicatorStyle>({
    left: 0,
    width: 0,
  });

  React.useLayoutEffect(() => {
    setIndicator(indicatorPosition(buttons.current.get(active ?? "") ?? null));
  }, [active, buttons]);

  return indicator;
}

function TabButton({
  active,
  label,
  onSelect,
  reference,
  tabStop,
}: {
  active: boolean;
  label: string;
  onSelect: () => void;
  reference: (node: HTMLButtonElement | null) => void;
  tabStop: boolean;
}) {
  return (
    <button
      aria-selected={active}
      className={cn(
        "relative z-10 rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
        FOCUS_RING,
        active ? "text-primary-foreground" : "text-muted-foreground",
      )}
      onClick={onSelect}
      ref={reference}
      role="tab"
      tabIndex={tabStop ? 0 : -1}
      type="button"
    >
      {label}
    </button>
  );
}

/**
 * Row of tabs with a pill that slides behind the active tab.
 *
 * Respects `prefers-reduced-motion`: the pill jumps without sliding.
 * Keyboard follows the WAI-ARIA APG tabs pattern: one tab stop, ArrowLeft /
 * ArrowRight (wrapping), Home and End move focus and select the tab.
 *
 * @example
 * ```tsx
 * <AnimatedTabs tabs={[{ value: "a", label: "A" }, { value: "b", label: "B" }]} />
 * ```
 */
export const AnimatedTabs = /* @__PURE__ */ named(
  "AnimatedTabs",
  ({
    className,
    defaultValue,
    onKeyDown,
    onValueChange,
    ref,
    tabs,
    value,
    ...props
  }: AnimatedTabsProps & { ref?: React.Ref<HTMLDivElement> }) => {
    const [active, setActive] = useControllableState<string | undefined>({
      defaultValue: defaultValue ?? tabs[0]?.value,
      onChange: (next) => {
        if (next !== undefined) onValueChange?.(next);
      },
      value,
    });
    const buttons = React.useRef(new Map<string, HTMLButtonElement>());
    const indicator = useIndicator(buttons, active);

    const hasActiveTab = tabs.some((tab) => tab.value === active);

    const handleKeyDown = (
      event: React.KeyboardEvent<HTMLDivElement>,
    ): void => {
      onKeyDown?.(event);
      moveRovingFocus(event, '[role="tab"]', { activate: true });
    };

    return (
      <div
        className={cn(
          "relative inline-flex items-center gap-1 rounded-lg border border-border bg-muted p-1",
          className,
        )}
        onKeyDown={handleKeyDown}
        ref={ref}
        role="tablist"
        tabIndex={-1}
        {...props}
      >
        <span
          aria-hidden="true"
          className="absolute top-1 z-0 h-[calc(100%-0.5rem)] rounded-md bg-primary transition-[left,width] duration-300 ease-out motion-reduce:transition-none"
          style={{ left: indicator.left, width: indicator.width }}
        />
        {tabs.map((tab, index) => (
          <TabButton
            active={tab.value === active}
            key={tab.value}
            label={tab.label}
            onSelect={() => {
              setActive(tab.value);
            }}
            reference={(node) => {
              if (node === null) {
                buttons.current.delete(tab.value);
              } else {
                buttons.current.set(tab.value, node);
              }
            }}
            tabStop={tab.value === active || (!hasActiveTab && index === 0)}
          />
        ))}
      </div>
    );
  },
);
