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
   * Use letters, digits, `.`, `_` and `-`: any other character, such as
   * whitespace, `;` or `,`, throws a `TypeError`.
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
   * and `-`. A character outside the RFC 6265 token set, such as whitespace,
   * `;`, `,` or `=`, throws a `TypeError`.
   * @example "site-theme"
   */
  name: string;
};

/** What the seed script needs to know about the `next-themes` provider. */
export type ThemeCookieSeedSettings = {
  /**
   * Leave it out under `next-themes`, whose own script then paints the page.
   * On a page with no `next-themes` (plain HTML, another framework), set it to
   * the attribute your CSS reads: the script then also puts the theme on
   * `<html>` before the first paint, as `next-themes` would, `"class"` as a
   * class and a `data-*` name as that attribute's value. It paints the cookie's
   * theme, else the stored one, else the system theme (`light` when
   * `enableSystem` is false); `"system"` paints `dark` or `light` from the
   * system. It sets no `color-scheme`: leave that to your stylesheet.
   * @example "class"
   */
  attribute?: "class" | `data-${string}`;
  /** Whether `"system"` is a choice the cookie may hold. */
  enableSystem: boolean;
  /** The cookie to read. */
  name: string;
  /** The `localStorage` key `next-themes` reads. */
  storageKey: string;
  /** The theme names the provider knows. */
  themes: readonly string[];
};

/**
 * A cookie name: the token characters of RFC 6265, so no whitespace, no
 * control character, and no `;`, `,` or `=`, which would end the pair or add an
 * attribute.
 */
const COOKIE_NAME = /^[\w!#$%&'*+.^`|~-]+$/;

/** A cookie `Domain`: letters, digits, `_`, `-` and dots. */
const COOKIE_DOMAIN = /^[\w.-]+$/;

/**
 * Throws when the cookie's name or domain could not stand in a cookie as is:
 * an empty one, or one with whitespace, a control character, `;`, `,`, `=` or
 * another character outside {@link COOKIE_NAME} or {@link COOKIE_DOMAIN}. A
 * bad value is a bug in the app, so it throws, on the server when a page
 * renders, and never writes a cookie the browser would read differently.
 *
 * @param cookie - The name, and the domain when there is one.
 * @throws TypeError naming the bad field.
 */
export function assertThemeCookie(
  cookie: Pick<ThemeCookieOptions, "domain" | "name">,
): void {
  check("name", cookie.name, COOKIE_NAME);
  check("domain", cookie.domain, COOKIE_DOMAIN);
}

/** Throws a `TypeError` naming `field` when a given `value` misses `pattern`. */
function check(
  field: string,
  value: string | undefined,
  pattern: RegExp,
): void {
  if (value !== undefined && !pattern.test(value)) {
    throw new TypeError(
      `themeCookie: invalid ${field} ${JSON.stringify(value)}`,
    );
  }
}

/**
 * A JSON string that is also safe inside an inline script and its HTML: `<`
 * cannot close the script, and U+2028 and U+2029 cannot end a line in an
 * engine that predates ES2019.
 */
function toScriptLiteral(value: unknown): string {
  return JSON.stringify(value)
    .replaceAll("<", String.raw`\u003c`)
    .replaceAll("\u2028", String.raw`\u2028`)
    .replaceAll("\u2029", String.raw`\u2029`);
}

/**
 * The source of the inline script that reads the theme cookie before the first
 * paint. When the value is a theme the provider knows, it stores that value
 * where `next-themes` reads it, so the first paint already has the shared
 * choice. Any other value, and a missing cookie, change nothing.
 *
 * Under `next-themes`, render it right before the provider's script. On a page
 * with no `next-themes`, pass `attribute`: the script then also paints `<html>`
 * itself. The source is a call of an arrow function, so two scripts join with
 * `;`.
 *
 * The name, the key and the themes go in as JSON with `<`, U+2028 and U+2029
 * escaped, so none of them can close the script or add code to it. The script
 * holds no `<` of its own, so a `<` in the source would come from the input.
 *
 * @example
 * // A page with no React: write this to a file at build, and load it with a
 * // blocking <script src> in <head>.
 * themeCookieScript({
 *   attribute: "class",
 *   enableSystem: true,
 *   name: "site-theme",
 *   storageKey: "theme",
 *   themes: ["light", "dark"],
 * });
 *
 * @param settings - The cookie and the provider's storage settings.
 * @returns the script source, ready for `dangerouslySetInnerHTML` or a file.
 * @throws TypeError when the name is not a valid cookie name, see {@link assertThemeCookie}.
 */
export function themeCookieScript({
  attribute,
  enableSystem,
  name,
  storageKey,
  themes,
}: ThemeCookieSeedSettings): string {
  assertThemeCookie({ name });
  check("attribute", attribute, /^(?:class|data-[\w-]+)$/);
  const allowed = enableSystem ? [...themes, "system"] : themes;
  const paint =
    attribute === undefined
      ? []
      : [attribute, enableSystem ? "system" : "light"];
  const values = [name, storageKey, allowed, ...paint];
  return `((n,k,t,a,d)=>{let v,e=document.documentElement;try{v=decodeURIComponent(("; "+document.cookie).split("; "+n+"=")[1].split(";")[0])}catch{}try{t.includes(v)?localStorage.setItem(k,v):v=localStorage.getItem(k)}catch{}if(a){v=v||d;if(v=="system")v=window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";a=="class"?(e.classList.remove(...t),e.classList.add(v)):e.setAttribute(a,v)}})(${values.map(toScriptLiteral).join(",")})`;
}

/**
 * The text to assign to `document.cookie` to save a theme choice. A page with
 * no React calls it from its own theme control.
 *
 * @example
 * document.cookie = themeCookieString(
 *   { domain: ".example.com", name: "site-theme" },
 *   "dark",
 *   location.protocol === "https:",
 * );
 *
 * @param cookie - The cookie's name, domain and lifetime.
 * @param value - The theme the visitor chose.
 * @param secure - Whether the page is on https, which adds `Secure`.
 * @returns the cookie text, with the attributes in a fixed order.
 * @throws TypeError when the name or the domain is not valid, see {@link assertThemeCookie}.
 */
export function themeCookieString(
  cookie: ThemeCookieOptions,
  value: string,
  secure: boolean,
): string {
  assertThemeCookie(cookie);
  const { domain, maxAge = 31_536_000, name } = cookie;
  return `${name}=${encodeURIComponent(value)}; Max-Age=${maxAge}; Path=/; SameSite=Lax${domain === undefined ? "" : `; Domain=${domain}`}${secure ? "; Secure" : ""}`;
}
