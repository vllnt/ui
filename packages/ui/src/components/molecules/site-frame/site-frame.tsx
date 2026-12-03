import type { ThemeProviderProps } from "next-themes";
import type { ReactNode } from "react";

import { named } from "../../../lib/named";
import type { ThemeCookieOptions } from "../../../lib/shell-theme-cookie";
import { SkipLink } from "../../atoms/skip-link/skip-link";
import { ThemeProvider } from "../../atoms/theme-provider/theme-provider";

import { ThemeCookieSeed } from "./theme-cookie-seed";
import { ThemeCookieSync } from "./theme-cookie-sync";

/** Props for {@link SiteFrame}. */
export type SiteFrameProps = {
  /** The header, a `SiteMain`, the footer and the theme bar, in that order. */
  children: ReactNode;
  /** The text of the skip link, which jumps to the page. */
  skipLabel: string;
  /**
   * Shares the theme choice between apps through a cookie. Without it the
   * choice lives in `localStorage`, one origin at a time. Leave it off inside
   * a `SiteThemeProvider` that has it. See {@link ThemeCookieOptions}.
   * @example { domain: ".example.com", name: "site-theme" }
   */
  themeCookie?: ThemeCookieOptions;
};

/** Props for {@link SiteThemeProvider}: every `next-themes` prop, and the cookie. */
export type SiteThemeProviderProps = ThemeProviderProps & {
  /**
   * Shares the theme choice between apps through a cookie, so a visitor who
   * picks dark on one app sees dark on the others, with no flash. Without it
   * the choice lives in `localStorage`, one origin at a time, as in `next-themes`.
   *
   * A script before the first paint copies the cookie into the `next-themes`
   * storage, and the provider saves the cookie when the visitor changes the
   * theme. A plain visit sets no cookie. A value that names no theme of the
   * provider changes nothing. The name and the domain come from the app: the
   * library has none.
   *
   * Set it on the outermost provider, and on no other. In a provider inside
   * another, the seed script runs after the outer script, too late for that
   * page's first paint, though a change of theme still writes the cookie. A
   * shell has no `storageKey` or `enableSystem`, so a shell inside a provider
   * that has this prop needs none: a second seed would use the defaults.
   * @example { domain: ".example.com", name: "site-theme" }
   */
  themeCookie?: ThemeCookieOptions;
};

/**
 * `next-themes` set up for a site shell: the `class` attribute, the system
 * theme by default, and no transition when the theme changes. Any prop replaces
 * its setting.
 *
 * With `themeCookie` it also shares the choice between apps through a cookie.
 * `nonce` and `scriptProps` go to the cookie script too.
 *
 * @example
 * <SiteThemeProvider enableColorScheme={false}>{children}</SiteThemeProvider>
 */
const SiteThemeProvider = /* @__PURE__ */ named(
  "SiteThemeProvider",
  ({
    children,
    themeCookie,
    ...props
  }: SiteThemeProviderProps): React.ReactElement => (
    <>
      {themeCookie ? (
        <ThemeCookieSeed cookie={themeCookie} provider={props} />
      ) : null}
      <ThemeProvider
        attribute="class"
        defaultTheme="system"
        disableTransitionOnChange
        enableSystem
        {...props}
      >
        {themeCookie ? <ThemeCookieSync cookie={themeCookie} /> : null}
        {children}
      </ThemeProvider>
    </>
  ),
);

/**
 * The theme provider and the skip link around the body of every page: the
 * default composition of {@link SiteThemeProvider} and `SkipLink`. The skip link
 * jumps to `SiteMain`. The app keeps the `html` and `body` elements, its fonts
 * and its providers.
 *
 * @example
 * <SiteFrame skipLabel="Skip to content">
 *   <header />
 *   <SiteMain>{children}</SiteMain>
 * </SiteFrame>
 */
const SiteFrame = /* @__PURE__ */ named(
  "SiteFrame",
  ({ children, skipLabel, ...props }: SiteFrameProps): React.ReactElement => (
    <SiteThemeProvider {...props}>
      <SkipLink>{skipLabel}</SkipLink>
      {children}
    </SiteThemeProvider>
  ),
);

export { SiteFrame, SiteThemeProvider };
