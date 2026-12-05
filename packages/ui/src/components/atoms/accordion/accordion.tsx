"use client";

import { createContext, use, useCallback, useId } from "react";

import {
  Accordion as AccordionPrimitive,
  AccordionHeader,
  AccordionItem as AccordionItemPrimitive,
  AccordionPanel,
  AccordionTrigger as AccordionTriggerPrimitive,
} from "@ui-sdk/react/accordion";
import { renderElement } from "@ui-sdk/react/primitive";
import type { ReactNode, RefCallback } from "react";

import { named } from "../../../lib/named";
import type { HeadingTag } from "../../../lib/types";
import { withDataAttributes } from "../../../lib/ui-sdk";
import { cn } from "../../../lib/utils";
import { guardAnimations } from "../../../lib/web-platform";

// Holds the id prefix that ties each trigger to its panel.
const AccordionIdContext = /* @__PURE__ */ createContext<null | string>(null);

/**
 * Builds the DOM id of an item's trigger or panel. The id replaces each
 * character of `value` outside `[A-Za-z0-9-]` with `_<hex code>_`, so it has
 * no whitespace and two different values never produce the same id.
 */
function getPartId(
  baseId: string,
  part: "content" | "trigger",
  value: string,
): string {
  const key = value.replaceAll(
    /[^\dA-Za-z-]/g,
    (character) => `_${(character.codePointAt(0) ?? 0).toString(16)}_`,
  );
  return `${baseId}-${part}-${key}`;
}

/** Classes of a trigger, which change with the open state. */
function getTriggerClassName(className: string | undefined) {
  return ({ open }: { open: boolean }) =>
    cn(
      "w-full flex items-center justify-between p-4 text-left font-medium transition-colors",
      "hover:bg-secondary/50",
      open && "bg-secondary/30",
      className,
    );
}

/**
 * Renders the panel as the old markup did: a closed panel stays laid out at
 * zero height and is `inert`, which takes it out of the tab order and the
 * accessibility tree while keeping its name and role. See
 * `useInertWhileClosed` for why the attribute alone is not enough.
 */
function renderPanel(props: Record<string, unknown>, state: { open: boolean }) {
  return renderElement(
    "div",
    { ...props, hidden: undefined, inert: !state.open },
    undefined,
    state,
  );
}

/**
 * ui-sdk's close animation sets `inert` on the panel and clears it when the
 * transition ends. React already rendered `inert` for the closed panel and
 * does not write it again, so the closed panel would turn reachable by Tab.
 * This puts `inert` back whenever it goes missing from a closed panel. It also
 * gives the panel the Web Animations ui-sdk reads on close, which jsdom lacks.
 */
function useInertWhileClosed(): RefCallback<HTMLDivElement> {
  return useCallback((panel: HTMLDivElement | null) => {
    if (!panel) {
      return;
    }
    guardAnimations(panel);
    const restore = () => {
      if (panel.hasAttribute("data-closed") && !panel.inert) {
        panel.inert = true;
      }
    };
    const observer = new MutationObserver(restore);
    observer.observe(panel, {
      attributeFilter: ["data-closed", "inert"],
      attributes: true,
    });
    return () => {
      observer.disconnect();
    };
  }, []);
}

function useAccordionId(): string {
  const baseId = use(AccordionIdContext);
  if (!baseId) {
    throw new Error("AccordionItem must be used within an Accordion");
  }
  return baseId;
}

export type AccordionProps = {
  children: ReactNode;
  className?: string;
  defaultValue?: string | string[];
  type?: "multiple" | "single";
};

function AccordionRoot({
  children,
  className,
  defaultValue,
  type = "single",
}: AccordionProps): React.ReactNode {
  const baseId = useId();

  return (
    <AccordionIdContext.Provider value={baseId}>
      <AccordionPrimitive
        className={cn(
          "my-6 divide-y divide-border rounded-lg border",
          className,
        )}
        defaultValue={
          typeof defaultValue === "string" ? [defaultValue] : defaultValue
        }
        multiple={type === "multiple"}
      >
        {children}
      </AccordionPrimitive>
    </AccordionIdContext.Provider>
  );
}

export type AccordionItemProps = {
  children: ReactNode;
  className?: string;
  value: string;
};

const AccordionItem = /* @__PURE__ */ named(
  "AccordionItem",
  function AccordionItem({
    children,
    className,
    value,
  }: AccordionItemProps): React.ReactNode {
    return (
      <AccordionItemPrimitive
        className={cn(
          "first:rounded-t-lg last:rounded-b-lg overflow-hidden",
          className,
        )}
        data-value={value}
        value={value}
      >
        {children}
      </AccordionItemPrimitive>
    );
  },
);

export type AccordionTriggerProps = {
  /** Heading tag around the trigger. Defaults to `h3`. */
  as?: HeadingTag;
  children: ReactNode;
  className?: string;
  icon?: ReactNode;
  /** The enclosing `AccordionItem` sets which panel the trigger opens. */
  value: string;
};

const AccordionTrigger = /* @__PURE__ */ named(
  "AccordionTrigger",
  function AccordionTrigger({
    as: tag = "h3",
    children,
    className,
    icon,
    value,
  }: AccordionTriggerProps): React.ReactNode {
    const baseId = useAccordionId();

    return (
      <AccordionHeader
        // Reset what a heading adds, so the trigger looks as it did without one.
        className="m-0 text-inherit [font:inherit]"
        render={(props, state) => renderElement(tag, props, undefined, state)}
      >
        <AccordionTriggerPrimitive
          className={getTriggerClassName(className)}
          id={getPartId(baseId, "trigger", value)}
          // ui-sdk leaves out `aria-controls`; the panel id comes from the value.
          render={withDataAttributes("button", () => ({
            "aria-controls": getPartId(baseId, "content", value),
          }))}
        >
          {({ open }) => (
            <>
              <span className="text-sm">{children}</span>
              {icon ? (
                <span
                  className={cn(
                    "size-4 flex-shrink-0 transition-transform duration-200",
                    open && "rotate-180",
                  )}
                >
                  {icon}
                </span>
              ) : (
                <svg
                  aria-hidden="true"
                  className={cn(
                    "size-4 flex-shrink-0 transition-transform duration-200",
                    open && "rotate-180",
                  )}
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    d="m6 9 6 6 6-6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                  />
                </svg>
              )}
            </>
          )}
        </AccordionTriggerPrimitive>
      </AccordionHeader>
    );
  },
);

export type AccordionContentProps = {
  children: ReactNode;
  className?: string;
  /** The enclosing `AccordionItem` sets which trigger opens the panel. */
  value: string;
};

const AccordionContent = /* @__PURE__ */ named(
  "AccordionContent",
  function AccordionContent({
    children,
    className,
    value,
  }: AccordionContentProps): React.ReactNode {
    const baseId = useAccordionId();
    const inertWhileClosed = useInertWhileClosed();

    return (
      <AccordionPanel
        className="h-[var(--accordion-panel-height)] overflow-hidden transition-[height,opacity] duration-200 [--radix-accordion-content-height:var(--accordion-panel-height)] [--radix-accordion-content-width:var(--accordion-panel-width)] data-[ending-style]:h-0 data-[starting-style]:h-0 data-[ending-style]:opacity-0 data-[starting-style]:opacity-0"
        id={getPartId(baseId, "content", value)}
        keepMounted
        ref={inertWhileClosed}
        render={renderPanel}
      >
        <div
          className={cn(
            "p-4 pt-0 text-sm text-muted-foreground [&>p]:mb-2 [&>pre]:my-2",
            className,
          )}
        >
          {children}
        </div>
      </AccordionPanel>
    );
  },
);

/** The root, with its parts as statics: `Accordion.Item`, `Accordion.Trigger` and `Accordion.Content`. */
const Accordion = /* @__PURE__ */ named("Accordion", AccordionRoot, () => ({
  Content: AccordionContent,
  Item: AccordionItem,
  Trigger: AccordionTrigger,
}));

export { Accordion, AccordionContent, AccordionItem, AccordionTrigger };
