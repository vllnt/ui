/**
 * A cookie that shares the theme choice between apps, and the two small pieces
 * of code that use it: the script that reads it before the first paint, and
 * the string that writes it when the visitor changes the theme.
 *
 * It holds no cookie name and no domain: the app passes both in.
 */

/**
 * The cookie that carries the theme choice across the apps of one site, e.g. a
 * `docs` and a `blog` app on subdomains of `example.com`. `next-themes` stays
 * the store of the page: the cookie is a copy that other apps can read.
 *
 * The cookie covers the whole host (`Path=/`) and uses `SameSite=Lax`, so a
 * visitor who follows a link from another site still gets it. It never carries
 * `HttpOnly`, because the page script reads it.
 *
 * @example
 * <SiteShell
 *   themeCookie={{ domain: ".example.com", name: "site-theme" }}
 *   {...shell}
 * />
 */
export type ThemeCookieOptions = {
  /**
   * The cookie's `Domain`, used as given: `".example.com"` shares the choice
   * with every subdomain. Without it the cookie belongs to the one host. A
   * browser drops a domain that is not a parent of the page, so leave it out
   * on `localhost`; the theme still works there, one origin at a time.
   */
  domain?: string;
  /**
   * How long the cookie lives, in seconds.
   * @default 31536000 (one year)
   */
  maxAge?: number;
  /**
   * The cookie's name. Every app that shares the choice uses the same name; an
   * app that must keep its own choice uses another. Use letters, digits, `_`
   * and `-`: a browser drops a cookie with any other name.
   * @example "site-theme"
   */
  name: string;
};

/** What the seed script needs to know about the `next-themes` provider. */
export type ThemeCookieSeedSettings = {
  /** Whether `"system"` is a choice the cookie may hold. */
  enableSystem: boolean;
  /** The cookie to read. */
  name: string;
  /** The `localStorage` key `next-themes` reads. */
  storageKey: string;
  /** The theme names the provider knows. */
  themes: readonly string[];
};

/** A JSON string that is also safe inside an inline script and its HTML. */
function toScriptLiteral(value: unknown): string {
  return JSON.stringify(value).replaceAll("<", String.raw`\u003c`);
}

/**
 * The source of the inline script that runs before the `next-themes` script.
 * It reads the cookie, and when the value is a theme the provider knows, it
 * stores that value where `next-themes` reads it, so the first paint already
 * has the shared choice. Any other value, and a missing cookie, change nothing.
 *
 * The name, the key and the themes go in as JSON with `<` escaped, so none of
 * them can close the script or add code to it. The script holds no `<` of its
 * own, so a `<` in the source would come from the input.
 *
 * @param settings - The cookie and the provider's storage settings.
 * @returns the script source, ready for `dangerouslySetInnerHTML`.
 */
export function themeCookieScript({
  enableSystem,
  name,
  storageKey,
  themes,
}: ThemeCookieSeedSettings): string {
  const allowed = enableSystem ? [...themes, "system"] : themes;
  return `((n,k,t)=>{try{let v=decodeURIComponent(("; "+document.cookie).split("; "+n+"=")[1].split(";")[0]);t.includes(v)&&localStorage.setItem(k,v)}catch{}})(${toScriptLiteral(name)},${toScriptLiteral(storageKey)},${toScriptLiteral(allowed)})`;
}

/**
 * The text to assign to `document.cookie` to save a theme choice.
 *
 * @param cookie - The cookie's name, domain and lifetime.
 * @param value - The theme the visitor chose.
 * @param secure - Whether the page is on https, which adds `Secure`.
 * @returns the cookie text, with the attributes in a fixed order.
 */
export function themeCookieString(
  cookie: ThemeCookieOptions,
  value: string,
  secure: boolean,
): string {
  const { domain, maxAge = 31_536_000, name } = cookie;
  return `${name}=${encodeURIComponent(value)}; Max-Age=${maxAge}; Path=/; SameSite=Lax${domain === undefined ? "" : `; Domain=${domain}`}${secure ? "; Secure" : ""}`;
}
