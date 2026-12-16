"use client";

import { useEffect, useRef } from "react";

import { named } from "../../../lib/named";
import type { ShellLinkSlot } from "../../../lib/shell-link";

/** A click on a shell link, as `ShellLinkEvents` reports it. */
export type ShellLinkClick = {
  /** The click, with its original target (the link or a child of it). */
  event: MouseEvent;
  /** The anchor that carries `data-shell-slot`. */
  link: HTMLAnchorElement;
  /** Where the shell draws the link. */
  slot: ShellLinkSlot;
};

export type ShellLinkEventsProps = {
  /** Called for each click on a shell link, the handler of the last render. */
  onLinkClick: (click: ShellLinkClick) => void;
};

const SLOTS = {
  bar: true,
  cta: true,
  footer: true,
  menu: true,
  switcher: true,
} satisfies Record<ShellLinkSlot, true>;

function isShellLinkSlot(value: string | undefined): value is ShellLinkSlot {
  return (
    value !== undefined && Object.prototype.hasOwnProperty.call(SLOTS, value)
  );
}

/**
 * Reports clicks on the links of the shell (`a[data-shell-slot]`), so an app
 * can send them to its own analytics. One click listener on the document, for
 * every shell part on the page. Renders nothing, and needs a hydrated app: a
 * page with no React can select on `data-shell-slot` in its own script.
 *
 * @example
 * ```tsx
 * <ShellLinkEvents onLinkClick={({ link, slot }) => track(slot, link.href)} />
 * ```
 */
const ShellLinkEvents = /* @__PURE__ */ named(
  "ShellLinkEvents",
  function ShellLinkEvents({ onLinkClick }: ShellLinkEventsProps): null {
    const handler = useRef(onLinkClick);

    useEffect(() => {
      handler.current = onLinkClick;
    });

    useEffect(() => {
      const listener = (event: MouseEvent): void => {
        const link =
          event.target instanceof Element
            ? event.target.closest("a[data-shell-slot]")
            : null;
        if (!(link instanceof HTMLAnchorElement)) return;
        const slot = link.dataset.shellSlot;
        if (!isShellLinkSlot(slot)) return;
        handler.current({ event, link, slot });
      };
      document.addEventListener("click", listener);
      return (): void => {
        document.removeEventListener("click", listener);
      };
    }, []);

    return null;
  },
);

export { ShellLinkEvents };
