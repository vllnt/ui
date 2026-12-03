import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { runInlineScript } from "../__tests__/run-inline-script";

import {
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

  it("escapes the name, so a hostile one cannot run code or close the script", () => {
    const hostile = `x"+(globalThis.__injected=1)+"</script><script>alert(1)`;
    const source = themeCookieScript({ ...SETTINGS, name: hostile });
    expect(source).not.toContain("<");
    const context = runInlineScript(source);
    expect(context).not.toHaveProperty("__injected");
    expect(localStorage.getItem("theme")).toBeNull();
  });

  it("escapes the storage key and the themes the same way", () => {
    const source = themeCookieScript({
      ...SETTINGS,
      storageKey: "</script>",
      themes: ["</script>"],
    });
    expect(source).not.toContain("<");
  });

  it.each([
    ["line separator", String.fromCodePoint(0x20_28)],
    ["paragraph separator", String.fromCodePoint(0x20_29)],
  ])("still parses with a %s in the name", (_name, separator) => {
    const source = themeCookieScript({ ...SETTINGS, name: `a${separator}b` });
    expect(() => runInlineScript(source)).not.toThrow();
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
