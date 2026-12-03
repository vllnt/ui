import { readFileSync } from "node:fs";
import { join } from "node:path";

import { fireEvent, render, screen, within } from "@testing-library/react";
import { useTheme } from "next-themes";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { runInlineScript } from "../../../__tests__/run-inline-script";
import { stubMatchMedia } from "../../../__tests__/stub-match-media";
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
