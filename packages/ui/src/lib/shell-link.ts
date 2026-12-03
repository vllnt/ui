import { createElement, Fragment, type ReactElement } from "react";

/**
 * Extra attributes for a link of the shell: any `data-*` key. The shell passes
 * on this prefix alone, so a link can carry a hook for an app's own script or
 * test, and cannot change its `href`, its handlers or its content.
 */
export type ShellLinkData = Readonly<
  Record<`data-${string}`, string | undefined>
>;

/**
 * Where the shell draws a link, written to the anchor as `data-shell-slot`:
 * the bar or the menu of the header, its button (`cta`), the list of sites
 * (`switcher`) or the footer. The values are a contract: an app can select on
 * them.
 */
export type ShellLinkSlot = "bar" | "cta" | "footer" | "menu" | "switcher";

/**
 * The attributes the shell adds to an anchor: `data-shell-slot`, the language
 * of the target page (`hrefLang`) when the link has one, and the `data-*` keys
 * of `link.data`. The shell drops any other key of `link.data`, so an object
 * that is not typed as `ShellLinkData` cannot set `href`, `onClick` or
 * `dangerouslySetInnerHTML` on the anchor. `data-shell-slot` always names the
 * slot, whatever `data` holds.
 */
export function shellLinkProps(
  slot: ShellLinkSlot,
  link?: { readonly data?: ShellLinkData; readonly hrefLang?: string },
): ShellLinkData & { "data-shell-slot": ShellLinkSlot; hrefLang?: string } {
  const data = Object.entries(link?.data ?? {}).filter(([key]) =>
    key.startsWith("data-"),
  );
  return {
    ...Object.fromEntries(data),
    "data-shell-slot": slot,
    ...(link?.hrefLang ? { hrefLang: link.hrefLang } : {}),
  };
}

/**
 * The short mark a link shows after its label, e.g. `EN` for a page in another
 * language: small muted text inside the anchor, so the link's name reads
 * `Label EN`. A space before the mark keeps the two words apart in that name;
 * on screen the link's flex gap sets them apart, and the space takes no room.
 * Nothing renders without a mark.
 */
export function linkMark(mark?: string): ReactElement | undefined {
  return mark
    ? createElement(
        Fragment,
        {},
        " ",
        createElement(
          "span",
          { className: "text-xs text-muted-foreground" },
          mark,
        ),
      )
    : undefined;
}
