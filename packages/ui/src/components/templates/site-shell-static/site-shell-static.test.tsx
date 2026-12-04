import { readFileSync } from "node:fs";
import { join } from "node:path";

import { fireEvent, render, screen, within } from "@testing-library/react";
import { useTheme } from "next-themes";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { firstPaintClass } from "../../../__tests__/first-paint-class";
import { runInlineScript } from "../../../__tests__/run-inline-script";
import { stubMatchMedia } from "../../../__tests__/stub-match-media";
import { themeCookieScript } from "../../../lib/shell-theme-cookie";
import { SiteFooter } from "../../molecules/site-footer/site-footer";
import { SiteThemeProvider } from "../../molecules/site-frame/site-frame";
import { SiteHeaderStatic } from "../../organisms/site-header-static/site-header-static";

import { SiteShellStatic } from "./site-shell-static";

function renderShell(mainClassName?: string) {
  return render(
    <SiteShellStatic
      footer={
        <SiteFooter
          brand="Acme"
          columns={[
            {
              heading: "Product",
              id: "product",
              links: [{ href: "/pricing", label: "Pricing" }],
            },
          ]}
          navLabel="Footer"
          otherSite="other site"
          tagline="Tools for builders."
        />
      }
      header={
        <SiteHeaderStatic
          brand="Acme"
          homeHref="/"
          items={[{ bar: "tablet", href: "/docs", label: "Docs" }]}
          labels={{
            home: "Acme home",
            menu: "Menu",
            open: "Open menu",
            primary: "Primary",
          }}
        />
      }
      {...(mainClassName === undefined ? {} : { mainClassName })}
      skipLabel="Skip to content"
    >
      <p>Page text</p>
    </SiteShellStatic>,
  );
}

beforeEach(() => {
  stubMatchMedia(false);
  localStorage.clear();
  document.documentElement.className = "";
  document.documentElement.removeAttribute("style");
});

afterEach(() => {
  vi.restoreAllMocks();
  document.cookie = "site-theme=; Max-Age=0; Path=/";
  document.cookie = "other-theme=; Max-Age=0; Path=/";
});

describe("SiteShellStatic", () => {
  it("has one skip link first, one main#main and a footer outside it", () => {
    const { container } = renderShell();
    const skips = container.querySelectorAll('a[href="#main"]');
    expect(skips).toHaveLength(1);
    expect(container.querySelector("a, button")).toBe(skips[0]);
    expect(container.querySelectorAll("main#main")).toHaveLength(1);
    expect(screen.getByRole("main")).not.toContainElement(
      screen.getByRole("contentinfo"),
    );
  });

  it("renders the static header and the footer column titles as h2", () => {
    renderShell();
    expect(
      within(screen.getByRole("banner")).getByRole("link", {
        name: "Acme home",
      }),
    ).toHaveAttribute("href", "/");
    expect(
      within(screen.getByRole("contentinfo")).getByRole("heading", {
        level: 2,
      }),
    ).toHaveTextContent("Product");
  });

  it("has no theme control: a setting needs script", () => {
    renderShell();
    expect(screen.queryByRole("radiogroup")).toBeNull();
  });

  it("leaves color-scheme to the app stylesheet", () => {
    renderShell();
    expect(document.documentElement.style.colorScheme).toBe("");
  });

  it("passes mainClassName to the main element", () => {
    renderShell("flex-1");
    expect(screen.getByRole("main")).toHaveClass("flex-1");
  });

  it("never imports the theme control, so a page ships none of its code", () => {
    const source = readFileSync(
      join(__dirname, "site-shell-static.tsx"),
      "utf8",
    );
    expect(source).not.toMatch(/theme-bar/);
    expect(source).not.toMatch(/["']use client["']/);
  });
});

function ThemeSetter(): React.ReactElement {
  const { setTheme } = useTheme();
  return (
    <button
      onClick={() => {
        setTheme("dark");
      }}
      type="button"
    >
      Set dark
    </button>
  );
}

describe("SiteShellStatic themeCookie", () => {
  it("renders the seed script before the script of next-themes", () => {
    const { container } = render(
      <SiteShellStatic
        footer={<footer />}
        header={<header />}
        skipLabel="Skip"
        themeCookie={{ name: "site-theme" }}
      >
        <p>Page text</p>
      </SiteShellStatic>,
    );
    const [seed, provider, ...rest] = [...container.querySelectorAll("script")];
    expect(rest).toEqual([]);
    expect(seed?.textContent).toContain("site-theme");
    expect(provider?.textContent).not.toContain("document.cookie");
  });

  it("seeds the stored theme from the cookie", () => {
    document.cookie = "site-theme=dark; Path=/";
    const { container } = render(
      <SiteShellStatic
        footer={<footer />}
        header={<header />}
        skipLabel="Skip"
        themeCookie={{ name: "site-theme" }}
      >
        <p>Page text</p>
      </SiteShellStatic>,
    );
    const seed = container.querySelector("script")?.textContent ?? "";
    runInlineScript(seed);
    expect(localStorage.getItem("theme")).toBe("dark");
  });

  it("only reads: a theme change writes no cookie", () => {
    const write = vi.spyOn(document, "cookie", "set");
    render(
      <SiteShellStatic
        footer={<footer />}
        header={<header />}
        skipLabel="Skip"
        themeCookie={{ name: "site-theme" }}
      >
        <ThemeSetter />
      </SiteShellStatic>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Set dark" }));
    expect(document.documentElement).toHaveClass("dark");
    expect(write).not.toHaveBeenCalled();
  });

  it("is the read-only half: the same change in a provider with the cookie writes it", () => {
    const write = vi.spyOn(document, "cookie", "set");
    render(
      <SiteThemeProvider themeCookie={{ name: "site-theme" }}>
        <ThemeSetter />
      </SiteThemeProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Set dark" }));
    expect(write).toHaveBeenCalledTimes(1);
  });

  it("changes nothing without it: one script", () => {
    const { container } = renderShell();
    expect(container.querySelectorAll("script")).toHaveLength(1);
  });
});

describe("SiteShellStatic reads the theme cookie with only its name", () => {
  const shell = (
    <SiteShellStatic
      footer={<footer />}
      header={<header />}
      skipLabel="Skip"
      themeCookie={{ name: "site-theme" }}
    >
      <p>Page text</p>
    </SiteShellStatic>
  );

  it("paints the theme of the cookie first", () => {
    document.cookie = "site-theme=dark; Path=/";
    expect(firstPaintClass(shell)).toBe("dark");
    expect(localStorage.getItem("theme")).toBe("dark");
  });

  it("paints the system theme on a plain visit", () => {
    expect(firstPaintClass(shell)).toBe("light");
    expect(localStorage.getItem("theme")).toBeNull();
  });

  it("ignores a cookie with another name and a value that is no theme", () => {
    document.cookie = "other-theme=dark; Path=/";
    document.cookie = "site-theme=purple; Path=/";
    expect(firstPaintClass(shell)).toBe("light");
    expect(localStorage.getItem("theme")).toBeNull();
  });

  it("paints the system theme without the prop, whatever the cookie", () => {
    document.cookie = "site-theme=dark; Path=/";
    expect(
      firstPaintClass(
        <SiteShellStatic
          footer={<footer />}
          header={<header />}
          skipLabel="Skip"
        >
          <p>Page text</p>
        </SiteShellStatic>,
      ),
    ).toBe("light");
  });
});

function scriptTexts(container: HTMLElement): string[] {
  return [...container.querySelectorAll("script")].map(
    (script) => script.textContent ?? "",
  );
}

describe("SiteShellStatic inside a SiteThemeProvider with themeCookie", () => {
  const outer = (shell: React.ReactElement): React.ReactElement => (
    <SiteThemeProvider
      defaultTheme="light"
      enableSystem={false}
      storageKey="community-theme"
      themeCookie={{ name: "site-theme" }}
    >
      {shell}
    </SiteThemeProvider>
  );
  const plainShell = (
    <SiteShellStatic footer={<footer />} header={<header />} skipLabel="Skip">
      <p>Page text</p>
    </SiteShellStatic>
  );
  const shellWithCookie = (
    <SiteShellStatic
      footer={<footer />}
      header={<header />}
      skipLabel="Skip"
      themeCookie={{ name: "site-theme" }}
    >
      <p>Page text</p>
    </SiteShellStatic>
  );

  it("sends one seed, built with the settings of the outer provider", () => {
    const { container } = render(outer(plainShell));
    const texts = scriptTexts(container);
    const seeds = texts.filter((text) => text.includes("document.cookie"));
    expect(texts).toHaveLength(2);
    expect(seeds).toHaveLength(1);
    expect(seeds[0]).toMatch(
      /\("site-theme","community-theme",\["light","dark"\]\)$/,
    );
  });

  it("paints the theme of the cookie with the storageKey of the outer provider", () => {
    document.cookie = "site-theme=dark; Path=/";
    expect(firstPaintClass(outer(plainShell))).toBe("dark");
    expect(localStorage.getItem("community-theme")).toBe("dark");
    expect(localStorage.getItem("theme")).toBeNull();
  });

  it("ignores a system cookie, as the outer provider has no system theme", () => {
    document.cookie = "site-theme=system; Path=/";
    expect(firstPaintClass(outer(plainShell))).toBe("light");
    expect(localStorage.getItem("community-theme")).toBeNull();
  });

  it("adds a second seed after the provider's script when the shell has the prop too", () => {
    const { container } = render(outer(shellWithCookie));
    const texts = scriptTexts(container);
    expect(texts.map((text) => text.includes("document.cookie"))).toEqual([
      true,
      false,
      true,
    ]);
    expect(texts[0]).toContain('"community-theme"');
    expect(texts[2]).toContain('"theme",["light","dark","system"]');
  });

  it("breaks the stored theme with the default storageKey when the shell has the prop too, as the docs warn", () => {
    const withDefaultKey = (
      <SiteThemeProvider
        defaultTheme="light"
        enableSystem={false}
        themeCookie={{ name: "site-theme" }}
      >
        {shellWithCookie}
      </SiteThemeProvider>
    );
    document.cookie = "site-theme=system; Path=/";
    expect(firstPaintClass(withDefaultKey)).toBe("light");
    expect(localStorage.getItem("theme")).toBe("system");
    document.documentElement.className = "";
    expect(firstPaintClass(withDefaultKey)).toBe("system");
  });
});

/** The `html` class and the stored theme after `paint` runs from `state`. */
function result(
  [cookie, stored]: readonly [null | string, null | string],
  key: string,
  paint: () => string,
): [string, null | string] {
  localStorage.clear();
  document.documentElement.className = "";
  document.cookie = "site-theme=; Max-Age=0; Path=/";
  if (cookie !== null) document.cookie = `site-theme=${cookie}; Path=/`;
  if (stored !== null) localStorage.setItem(key, stored);
  return [paint(), localStorage.getItem(key)];
}

/** Runs the string as a page with no React would, with a light system. */
function runString(source: string): string {
  runInlineScript(source, {
    document,
    localStorage,
    window: { matchMedia: () => ({ matches: false }) },
  });
  return document.documentElement.className;
}

describe("themeCookieScript with attribute, against the React path", () => {
  const STATES = [
    ["a dark cookie", "dark", null],
    ["a light cookie over a dark store", "light", "dark"],
    ["a dark store and no cookie", null, "dark"],
    ["no cookie and nothing stored", null, null],
    ["an unknown cookie over a dark store", "purple", "dark"],
    ["a system cookie", "system", null],
  ] as const;

  it.each(STATES)(
    "paints what SiteShellStatic paints, with %s",
    (_label, cookie, stored) => {
      const react = result([cookie, stored], "theme", () =>
        firstPaintClass(
          <SiteShellStatic
            footer={<footer />}
            header={<header />}
            skipLabel="Skip"
            themeCookie={{ name: "site-theme" }}
          >
            <p>Page</p>
          </SiteShellStatic>,
        ),
      );
      const string = result([cookie, stored], "theme", () =>
        runString(
          themeCookieScript({
            attribute: "class",
            enableSystem: true,
            name: "site-theme",
            storageKey: "theme",
            themes: ["light", "dark"],
          }),
        ),
      );
      expect(string).toEqual(react);
    },
  );

  it.each(STATES)(
    "paints what a provider with a custom key and no system paints, with %s",
    (_label, cookie, stored) => {
      const react = result([cookie, stored], "mode", () =>
        firstPaintClass(
          <SiteThemeProvider
            defaultTheme="light"
            enableSystem={false}
            storageKey="mode"
            themeCookie={{ name: "site-theme" }}
          >
            <p>Page</p>
          </SiteThemeProvider>,
        ),
      );
      const string = result([cookie, stored], "mode", () =>
        runString(
          themeCookieScript({
            attribute: "class",
            enableSystem: false,
            name: "site-theme",
            storageKey: "mode",
            themes: ["light", "dark"],
          }),
        ),
      );
      expect(string).toEqual(react);
    },
  );
});
