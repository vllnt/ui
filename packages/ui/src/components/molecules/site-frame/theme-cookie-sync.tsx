"use client";

import { useEffect, useRef } from "react";

import { useTheme } from "next-themes";

import {
  assertThemeCookie,
  type ThemeCookieOptions,
  themeCookieString,
} from "../../../lib/shell-theme-cookie";

/** Props for {@link ThemeCookieSync}. */
export type ThemeCookieSyncProps = {
  /** The cookie to write: its name and attributes. */
  cookie: ThemeCookieOptions;
};

/**
 * Writes the theme cookie when the visitor changes the theme, and at no other
 * time. It remembers the first theme it sees, which the page already had, and
 * writes when the theme later differs from the one before. A plain visit sets
 * no cookie, and a visit that arrives with a cookie leaves it alone.
 *
 * It renders nothing. It reads the theme through `next-themes`, so any
 * `setTheme` call in the app counts, the theme control's or another.
 *
 * A name or a domain that cannot stand in a cookie throws when it renders, on
 * the server too, so the bug shows on the first render and not on a click.
 */
export function ThemeCookieSync({
  cookie,
}: ThemeCookieSyncProps): React.ReactNode {
  assertThemeCookie(cookie);
  const { theme, themes } = useTheme();
  const previous = useRef<string | undefined>(undefined);

  useEffect(() => {
    if (theme === undefined || theme === previous.current) return;
    const isChange = previous.current !== undefined;
    previous.current = theme;
    if (isChange && themes.includes(theme)) {
      document.cookie = themeCookieString(
        cookie,
        theme,
        window.location.protocol === "https:",
      );
    }
  }, [cookie, theme, themes]);

  return null;
}
