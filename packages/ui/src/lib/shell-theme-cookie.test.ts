import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { runInlineScript } from "../__tests__/run-inline-script";

import {
  type ThemeCookieOptions,
  themeCookieScript,
  type ThemeCookieSeedSettings,
  themeCookieString,
} from "./shell-theme-cookie";

const SETTINGS: ThemeCookieSeedSettings = {
  enableSystem: true,
  name: "site-theme",
  storageKey: "theme",
  themes: ["light", "dark"],
};

const setCookies: string[] = [];

function setCookie(name: string, value: string): void {
  document.cookie = `${name}=${value}; Path=/`;
  setCookies.push(name);
}

function runSeed(settings: Partial<ThemeCookieSeedSettings> = {}): void {
  runInlineScript(themeCookieScript({ ...SETTINGS, ...settings }));
}

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  setCookies.splice(0).forEach((name) => {
    document.cookie = `${name}=; Max-Age=0; Path=/`;
  });
});

describe("themeCookieScript", () => {
  it("stores the cookie's theme where next-themes reads it", () => {
    setCookie("site-theme", "dark");
    runSeed();
    expect(localStorage.getItem("theme")).toBe("dark");
  });

  it("stores under the storage key it is given", () => {
    setCookie("site-theme", "dark");
    runSeed({ storageKey: "my-key" });
    expect(localStorage.getItem("my-key")).toBe("dark");
    expect(localStorage.getItem("theme")).toBeNull();
  });

  it("lets the cookie win over a theme stored before", () => {
    localStorage.setItem("theme", "light");
    setCookie("site-theme", "dark");
    runSeed();
    expect(localStorage.getItem("theme")).toBe("dark");
  });

  it("changes nothing when there is no cookie", () => {
    localStorage.setItem("theme", "light");
    runSeed();
    expect(localStorage.getItem("theme")).toBe("light");
  });

  it("ignores a value that is not a theme of the provider", () => {
    localStorage.setItem("theme", "light");
    setCookie("site-theme", "purple");
    runSeed();
    expect(localStorage.getItem("theme")).toBe("light");
  });

  it("ignores a value that only starts like a theme", () => {
    setCookie("site-theme", "darker");
    runSeed();
    expect(localStorage.getItem("theme")).toBeNull();
  });

  it("accepts system when the provider enables it", () => {
    setCookie("site-theme", "system");
    runSeed();
    expect(localStorage.getItem("theme")).toBe("system");
  });

  it("ignores system when the provider does not enable it", () => {
    setCookie("site-theme", "system");
    runSeed({ enableSystem: false });
    expect(localStorage.getItem("theme")).toBeNull();
  });

  it("accepts a custom theme the provider knows", () => {
    setCookie("site-theme", "sepia");
    runSeed({ themes: ["light", "dark", "sepia"] });
    expect(localStorage.getItem("theme")).toBe("sepia");
  });

  it("reads a value that was encoded", () => {
    setCookie("site-theme", encodeURIComponent("high contrast"));
    runSeed({ themes: ["high contrast"] });
    expect(localStorage.getItem("theme")).toBe("high contrast");
  });

  it("reads the cookie of that name, not one that ends or starts like it", () => {
    setCookie("my-site-theme", "light");
    setCookie("site-theme-2", "light");
    setCookie("site-theme", "dark");
    runSeed();
    expect(localStorage.getItem("theme")).toBe("dark");
  });

  it("does not throw when storage is blocked", () => {
    setCookie("site-theme", "dark");
    const source = themeCookieScript(SETTINGS);
    expect(() =>
      runInlineScript(source, {
        document,
        get localStorage(): never {
          throw new DOMException("blocked", "SecurityError");
        },
      }),
    ).not.toThrow();
  });

  it("escapes the storage key, so a hostile one cannot run code or close the script", () => {
    const hostile = `x"+(globalThis.__injected=1)+"</script><script>alert(1)`;
    const source = themeCookieScript({ ...SETTINGS, storageKey: hostile });
    expect(source).not.toContain("<");
    const context = runInlineScript(source);
    expect(context).not.toHaveProperty("__injected");
  });

  it("escapes the themes the same way", () => {
    const source = themeCookieScript({
      ...SETTINGS,
      storageKey: "</script>",
      themes: ["</script>"],
    });
    expect(source).not.toContain("<");
  });

  it("keeps a </script> in a theme inside the script when the HTML parses it", () => {
    setCookie("site-theme", "dark");
    const source = themeCookieScript({
      ...SETTINGS,
      themes: ["dark", "</script><img src=x onerror=alert(1)>"],
    });
    const template = document.createElement("template");
    template.innerHTML = `<script>${source}</script>`;
    const [script, ...rest] = [...template.content.childNodes];
    expect(rest).toEqual([]);
    expect(script?.textContent).toBe(source);
    runInlineScript(script?.textContent ?? "");
    expect(localStorage.getItem("theme")).toBe("dark");
  });

  it.each([
    ["line separator", String.fromCodePoint(0x20_28)],
    ["paragraph separator", String.fromCodePoint(0x20_29)],
  ])("still parses with a %s in the storage key", (_name, separator) => {
    const source = themeCookieScript({
      ...SETTINGS,
      storageKey: `a${separator}b`,
    });
    expect(() => runInlineScript(source)).not.toThrow();
  });

  it("holds no paint step without attribute", () => {
    const source = themeCookieScript(SETTINGS);
    expect(source).not.toContain("documentElement");
    expect(source).not.toContain("matchMedia");
  });

  it("joins a second script with ; and both run", () => {
    setCookie("site-theme", "dark");
    const source = [
      themeCookieScript(SETTINGS),
      themeCookieScript({ ...SETTINGS, storageKey: "mode" }),
    ].join(";");
    runInlineScript(source);
    expect(localStorage.getItem("theme")).toBe("dark");
    expect(localStorage.getItem("mode")).toBe("dark");
  });
});

const PAINT: ThemeCookieSeedSettings = { ...SETTINGS, attribute: "class" };

/** Runs the script on a page with no next-themes; the system theme is `system`. */
function paint(
  settings: Partial<ThemeCookieSeedSettings> = {},
  system: "dark" | "light" = "light",
): void {
  runInlineScript(themeCookieScript({ ...PAINT, ...settings }), {
    document,
    localStorage,
    window: { matchMedia: () => ({ matches: system === "dark" }) },
  });
}

describe("themeCookieScript with attribute, on a page with no next-themes", () => {
  beforeEach(() => {
    document.documentElement.className = "";
    document.documentElement.removeAttribute("data-theme");
  });

  it("puts the cookie's theme on <html> as a class", () => {
    setCookie("site-theme", "dark");
    paint();
    expect(document.documentElement.className).toBe("dark");
    expect(localStorage.getItem("theme")).toBe("dark");
  });

  it("replaces a theme class already there and keeps the others", () => {
    document.documentElement.className = "light font-sans";
    setCookie("site-theme", "dark");
    paint();
    expect(document.documentElement.className).toBe("font-sans dark");
  });

  it("sets a data attribute instead when asked", () => {
    setCookie("site-theme", "dark");
    paint({ attribute: "data-theme" });
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(document.documentElement.className).toBe("");
  });

  it("paints the stored theme when there is no cookie", () => {
    localStorage.setItem("theme", "dark");
    paint();
    expect(document.documentElement.className).toBe("dark");
  });

  it("paints the stored theme when the cookie names no theme", () => {
    localStorage.setItem("theme", "dark");
    setCookie("site-theme", "purple");
    paint();
    expect(document.documentElement.className).toBe("dark");
  });

  it("follows the system with no cookie and nothing stored", () => {
    paint({}, "dark");
    expect(document.documentElement.className).toBe("dark");
  });

  it("follows the system for a cookie that holds system", () => {
    setCookie("site-theme", "system");
    paint({}, "dark");
    expect(document.documentElement.className).toBe("dark");
    expect(localStorage.getItem("theme")).toBe("system");
  });

  it("paints light by default when system is not a choice", () => {
    paint({ enableSystem: false }, "dark");
    expect(document.documentElement.className).toBe("light");
  });

  it("still paints the cookie's theme when storage is blocked", () => {
    setCookie("site-theme", "dark");
    expect(() =>
      runInlineScript(themeCookieScript(PAINT), {
        document,
        get localStorage(): never {
          throw new DOMException("blocked", "SecurityError");
        },
        window: { matchMedia: () => ({ matches: false }) },
      }),
    ).not.toThrow();
    expect(document.documentElement.className).toBe("dark");
  });

  it("paints the default when the cookie names no theme and storage is blocked", () => {
    setCookie("site-theme", "foo");
    runInlineScript(themeCookieScript(PAINT), {
      document,
      get localStorage(): never {
        throw new DOMException("blocked", "SecurityError");
      },
      window: { matchMedia: () => ({ matches: false }) },
    });
    expect(document.documentElement.className).toBe("light");
  });

  it("changes nothing, and does not throw, for a stored value the DOM refuses", () => {
    document.documentElement.className = "light";
    localStorage.setItem("theme", "a b");
    expect(() => {
      paint();
    }).not.toThrow();
    expect(document.documentElement.className).toBe("light");
  });

  it.each(["data-", "data-x onload", 'data-x"y'] as const)(
    "rejects the attribute %j",
    (attribute) => {
      expect(() => themeCookieScript({ ...SETTINGS, attribute })).toThrow(
        TypeError,
      );
    },
  );
});

/** Names and domains a browser would read as more than one cookie field. */
const HOSTILE = [
  ["a semicolon", "site-theme; Domain=evil.com"],
  ["a comma", "a,b"],
  ["an equals sign", "a=b"],
  ["a space", "a b"],
  ["a tab", "a\tb"],
  ["a line feed", "a\nb"],
  ["a NUL", "a\u0000b"],
  ["a DEL", "a\u007Fb"],
  ["a line separator", `a${String.fromCodePoint(0x20_28)}b`],
  ["the empty string", ""],
];

describe("cookie names and domains", () => {
  it.each(HOSTILE)(
    "throws on a name with %s, in the script",
    (_label, name) => {
      expect(() => themeCookieScript({ ...SETTINGS, name })).toThrow(TypeError);
    },
  );

  it.each(HOSTILE)(
    "throws on a name with %s, in the writer",
    (_label, name) => {
      expect(() => themeCookieString({ name }, "dark", false)).toThrow(
        TypeError,
      );
    },
  );

  it.each(HOSTILE.filter(([, value]) => value !== ""))(
    "throws on a domain with %s",
    (_label, domain) => {
      expect(() =>
        themeCookieString({ domain, name: "site-theme" }, "dark", false),
      ).toThrow(TypeError);
    },
  );

  it("treats an empty domain as none", () => {
    expect(themeCookieString({ domain: "", name: "t" }, "dark", false)).toBe(
      "t=dark; Max-Age=31536000; Path=/; SameSite=Lax",
    );
  });

  it.each([Number.NaN, 1.5, Number.POSITIVE_INFINITY])(
    "throws on a maxAge of %s",
    (maxAge) => {
      expect(() =>
        themeCookieString({ maxAge, name: "t" }, "dark", false),
      ).toThrow(TypeError);
    },
  );

  it("throws on a maxAge that is a string at run time", () => {
    const cookie: ThemeCookieOptions = Object.defineProperty(
      { name: "t" },
      "maxAge",
      { enumerable: true, value: "1; Domain=evil.com" },
    );
    expect(() => themeCookieString(cookie, "dark", false)).toThrow(TypeError);
  });

  it("accepts the names and domains a site uses", () => {
    expect(() =>
      themeCookieString(
        { domain: ".example.com", name: "site_theme-2" },
        "dark",
        true,
      ),
    ).not.toThrow();
  });
});

describe("themeCookieString", () => {
  it("writes the name, the value and the defaults", () => {
    expect(themeCookieString({ name: "site-theme" }, "dark", false)).toBe(
      "site-theme=dark; Max-Age=31536000; Path=/; SameSite=Lax",
    );
  });

  it("writes every option it is given, the domain as it is", () => {
    expect(
      themeCookieString(
        { domain: ".example.com", maxAge: 600, name: "site-theme" },
        "light",
        false,
      ),
    ).toBe(
      "site-theme=light; Max-Age=600; Path=/; SameSite=Lax; Domain=.example.com",
    );
  });

  it("always sets the whole host and Lax, which the options cannot change", () => {
    const text = themeCookieString({ name: "t" }, "dark", false);
    expect(text).toContain("; Path=/;");
    expect(text).toContain("; SameSite=Lax");
  });

  it("adds Secure on https only", () => {
    expect(themeCookieString({ name: "t" }, "dark", true)).toMatch(/; Secure$/);
    expect(themeCookieString({ name: "t" }, "dark", false)).not.toContain(
      "Secure",
    );
  });

  it("never writes HttpOnly, because the page script has to read it", () => {
    expect(themeCookieString({ name: "t" }, "dark", true)).not.toContain(
      "HttpOnly",
    );
  });

  it("encodes a value, so the seed script can read it back", () => {
    expect(themeCookieString({ name: "t" }, "a b;c", false)).toContain(
      "t=a%20b%3Bc;",
    );
  });
});
