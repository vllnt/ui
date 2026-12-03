import type { ThemeProviderProps } from "next-themes";

import {
  DEFAULT_THEME_NAMES,
  DEFAULT_THEME_STORAGE_KEY,
  type ThemeCookieOptions,
  themeCookieScript,
} from "../../../lib/shell-theme-cookie";

/** Props for {@link ThemeCookieSeed}. */
export type ThemeCookieSeedProps = {
  /** The cookie to read. The seed reads the cookie and never writes it, so the name is enough. */
  cookie: Pick<ThemeCookieOptions, "name">;
  /**
   * The settings of the `next-themes` provider the seed sits before. Pass the
   * same `enableSystem`, `storageKey`, `themes`, `nonce` and `scriptProps` that
   * the provider gets; leave out the ones it leaves out.
   */
  provider?: Pick<
    ThemeProviderProps,
    "enableSystem" | "nonce" | "scriptProps" | "storageKey" | "themes"
  >;
};

/**
 * The inline script that copies the theme cookie into the `next-themes`
 * storage. Render it right before the provider: it then runs before the
 * provider's own script, so the first paint uses the shared choice.
 *
 * It carries the provider's `nonce` and `scriptProps`, so a strict CSP that
 * allows the provider's script allows this one. It writes no cookie.
 *
 * This component runs on the server, so the page needs no script of its own.
 */
export function ThemeCookieSeed({
  cookie,
  provider = {},
}: ThemeCookieSeedProps): React.ReactElement {
  const {
    enableSystem = true,
    nonce,
    scriptProps,
    storageKey = DEFAULT_THEME_STORAGE_KEY,
    themes = DEFAULT_THEME_NAMES,
  } = provider;
  return (
    <script
      {...scriptProps}
      dangerouslySetInnerHTML={{
        __html: themeCookieScript({
          enableSystem,
          name: cookie.name,
          storageKey,
          themes,
        }),
      }}
      nonce={typeof window === "undefined" ? nonce : ""}
      suppressHydrationWarning
    />
  );
}
