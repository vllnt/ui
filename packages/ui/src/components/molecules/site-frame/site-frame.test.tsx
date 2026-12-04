import { fireEvent, render, screen } from "@testing-library/react";
import type { ReactElement } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { firstPaintClass } from "../../../__tests__/first-paint-class";
import { runInlineScript } from "../../../__tests__/run-inline-script";
import { stubMatchMedia } from "../../../__tests__/stub-match-media";
import type { ThemeCookieOptions } from "../../../lib/shell-theme-cookie";
import { ThemeBar } from "../theme-bar/theme-bar";

import { SiteFrame, SiteThemeProvider } from "./site-frame";

const OPTIONS = { dark: "Dark", light: "Light", system: "System" };

const COOKIE: ThemeCookieOptions = {
  domain: ".example.com",
  maxAge: 600,
  name: "site-theme",
};

function bar(): ReactElement {
  return <ThemeBar label="Theme" options={OPTIONS} />;
}

function scripts(container: HTMLElement): string[] {
  return [...container.querySelectorAll("script")].map(
    (script) => script.textContent,
  );
}

/** Parses server HTML with the DOM, not a regular expression. */
function serverScripts(html: string): HTMLScriptElement[] {
  const template = document.createElement("template");
  template.innerHTML = html;
  return [...template.content.querySelectorAll("script")];
}

/** Runs the seed script the way the browser does: before the provider mounts. */
function runSeedOf(element: ReactElement): void {
  const source = serverScripts(renderToString(element))[0]?.textContent;
  if (source === undefined) throw new Error("no seed script in the HTML");
  runInlineScript(source);
}

beforeEach(() => {
  stubMatchMedia();
  localStorage.clear();
  document.documentElement.className = "";
  document.documentElement.removeAttribute("style");
});

afterEach(() => {
  vi.restoreAllMocks();
  document.cookie = "site-theme=; Max-Age=0; Path=/";
});

describe("SiteFrame", () => {
  it("puts the skip link first, before the page content", () => {
    const { container } = render(
      <SiteFrame skipLabel="Skip to content">
        <header>Header</header>
        <main id="main">Page</main>
      </SiteFrame>,
    );
    const links = container.querySelectorAll('a[href="#main"]');
    expect(links).toHaveLength(1);
    expect(links[0]).toHaveTextContent("Skip to content");
    const first = container.querySelector("a, header, main");
    expect(first).toBe(links[0]);
  });

  it("renders its children after the skip link", () => {
    render(
      <SiteFrame skipLabel="Skip to content">
        <p>Body</p>
      </SiteFrame>,
    );
    expect(screen.getByText("Body")).toBeInTheDocument();
  });

  it("hands themeCookie to the theme provider", () => {
    const { container } = render(
      <SiteFrame skipLabel="Skip" themeCookie={COOKIE}>
        <p>Body</p>
      </SiteFrame>,
    );
    expect(scripts(container)).toHaveLength(2);
  });

  it("adds no script of its own without themeCookie", () => {
    const { container } = render(
      <SiteFrame skipLabel="Skip">
        <p>Body</p>
      </SiteFrame>,
    );
    expect(scripts(container)).toHaveLength(1);
  });
});

describe("SiteThemeProvider", () => {
  it("defaults to the class attribute and the system theme", () => {
    render(
      <SiteThemeProvider>
        <span>themed</span>
      </SiteThemeProvider>,
    );
    expect(screen.getByText("themed")).toBeInTheDocument();
    expect(document.documentElement).toHaveClass("light");
  });

  it("lets a prop replace a default", () => {
    render(
      <SiteThemeProvider defaultTheme="dark" enableSystem={false}>
        <span>themed</span>
      </SiteThemeProvider>,
    );
    expect(document.documentElement).toHaveClass("dark");
  });
});

const NO_WINDOW: unknown = undefined;

/** What the server sends: the same render with no `window`. */
function serverHtml(element: ReactElement): string {
  vi.stubGlobal("window", NO_WINDOW);
  try {
    return renderToString(element);
  } finally {
    vi.unstubAllGlobals();
  }
}

describe("SiteThemeProvider on the server", () => {
  it("sends the seed script before the script of next-themes, both with the nonce", () => {
    const html = serverHtml(
      <SiteThemeProvider
        defaultTheme="light"
        nonce="abc123"
        themeCookie={COOKIE}
      >
        <span>themed</span>
      </SiteThemeProvider>,
    );
    const scriptTags = serverScripts(html);
    expect(scriptTags).toHaveLength(2);
    expect(
      scriptTags.every((tag) => tag.getAttribute("nonce") === "abc123"),
    ).toBe(true);
    expect(html.indexOf("document.cookie")).toBeGreaterThan(-1);
    expect(html.indexOf("document.cookie")).toBeLessThan(
      html.indexOf("localStorage.getItem(i)"),
    );
  });

  it("sends one script without themeCookie", () => {
    const html = serverHtml(
      <SiteThemeProvider defaultTheme="light" nonce="abc123">
        <span>themed</span>
      </SiteThemeProvider>,
    );
    expect(serverScripts(html)).toHaveLength(1);
    expect(html).not.toContain("document.cookie");
  });

  it("sends the same page to every visitor, whatever their cookie", () => {
    const page = (
      <SiteThemeProvider defaultTheme="light" themeCookie={COOKIE}>
        <span>themed</span>
      </SiteThemeProvider>
    );
    const without = serverHtml(page);
    document.cookie = "site-theme=dark; Path=/";
    expect(serverHtml(page)).toBe(without);
  });
});

describe("SiteThemeProvider without themeCookie", () => {
  it("renders only the script of next-themes", () => {
    const { container } = render(
      <SiteThemeProvider>
        <span>themed</span>
      </SiteThemeProvider>,
    );
    const [only, ...rest] = scripts(container);
    expect(rest).toEqual([]);
    expect(only).not.toContain("document.cookie");
  });

  it("writes no cookie when the theme changes", () => {
    const write = vi.spyOn(document, "cookie", "set");
    render(
      <SiteThemeProvider defaultTheme="light" enableSystem>
        {bar()}
      </SiteThemeProvider>,
    );
    fireEvent.click(screen.getByRole("radio", { name: "Dark" }));
    expect(screen.getByRole("radio", { name: "Dark" })).toBeChecked();
    expect(write).not.toHaveBeenCalled();
  });
});

describe("SiteThemeProvider with themeCookie", () => {
  it("puts the seed script before the script of next-themes", () => {
    const { container } = render(
      <SiteThemeProvider themeCookie={COOKIE}>
        <span>themed</span>
      </SiteThemeProvider>,
    );
    const [seed, provider, ...rest] = scripts(container);
    expect(rest).toEqual([]);
    expect(seed).toContain("document.cookie");
    expect(seed).toContain("site-theme");
    expect(provider).not.toContain("document.cookie");
  });

  it("seeds the stored theme from the cookie, so the provider starts on it", () => {
    document.cookie = "site-theme=dark; Path=/";
    const app = (
      <SiteThemeProvider defaultTheme="light" enableSystem themeCookie={COOKIE}>
        {bar()}
      </SiteThemeProvider>
    );
    runSeedOf(app);
    render(app);
    expect(localStorage.getItem("theme")).toBe("dark");
    expect(screen.getByRole("radio", { name: "Dark" })).toBeChecked();
    expect(document.documentElement).toHaveClass("dark");
  });

  it("seeds under the storage key and themes the provider is given", () => {
    document.cookie = "site-theme=sepia; Path=/";
    runSeedOf(
      <SiteThemeProvider
        storageKey="mode"
        themeCookie={COOKIE}
        themes={["light", "dark", "sepia"]}
      >
        <span>themed</span>
      </SiteThemeProvider>,
    );
    expect(localStorage.getItem("mode")).toBe("sepia");
    expect(localStorage.getItem("theme")).toBeNull();
  });

  it("falls back to the default when the cookie holds no known theme", () => {
    document.cookie = "site-theme=purple; Path=/";
    const app = (
      <SiteThemeProvider defaultTheme="light" enableSystem themeCookie={COOKIE}>
        {bar()}
      </SiteThemeProvider>
    );
    runSeedOf(app);
    render(app);
    expect(localStorage.getItem("theme")).toBeNull();
    expect(screen.getByRole("radio", { name: "Light" })).toBeChecked();
    expect(document.documentElement).toHaveClass("light");
  });

  it("keeps the theme the visitor stored when the cookie is invalid", () => {
    localStorage.setItem("theme", "dark");
    document.cookie = "site-theme=purple; Path=/";
    runSeedOf(
      <SiteThemeProvider themeCookie={COOKIE}>
        <span>themed</span>
      </SiteThemeProvider>,
    );
    expect(localStorage.getItem("theme")).toBe("dark");
  });

  it("gives the seed script the script props of the provider", () => {
    const { container } = render(
      <SiteThemeProvider
        scriptProps={{ "data-purpose": "theme" }}
        themeCookie={COOKIE}
      >
        <span>themed</span>
      </SiteThemeProvider>,
    );
    const [seed, provider] = [...container.querySelectorAll("script")];
    expect(seed?.getAttribute("data-purpose")).toBe("theme");
    expect(provider?.getAttribute("data-purpose")).toBe("theme");
  });

  it("writes the cookie, with its attributes, when the visitor changes the theme", () => {
    const write = vi.spyOn(document, "cookie", "set");
    render(
      <SiteThemeProvider defaultTheme="light" enableSystem themeCookie={COOKIE}>
        {bar()}
      </SiteThemeProvider>,
    );
    fireEvent.click(screen.getByRole("radio", { name: "Dark" }));
    expect(write).toHaveBeenCalledTimes(1);
    expect(write).toHaveBeenCalledWith(
      "site-theme=dark; Max-Age=600; Path=/; SameSite=Lax; Domain=.example.com",
    );
  });

  it("writes again for each later change, system included", () => {
    const write = vi.spyOn(document, "cookie", "set");
    render(
      <SiteThemeProvider defaultTheme="light" enableSystem themeCookie={COOKIE}>
        {bar()}
      </SiteThemeProvider>,
    );
    fireEvent.click(screen.getByRole("radio", { name: "Dark" }));
    fireEvent.click(screen.getByRole("radio", { name: "System" }));
    fireEvent.click(screen.getByRole("radio", { name: "Light" }));
    expect(write.mock.calls.map(([text]) => text.split(";")[0])).toEqual([
      "site-theme=dark",
      "site-theme=system",
      "site-theme=light",
    ]);
  });

  it("stores a real cookie the next visit can read", () => {
    render(
      <SiteThemeProvider
        defaultTheme="light"
        enableSystem
        themeCookie={{ name: "site-theme" }}
      >
        {bar()}
      </SiteThemeProvider>,
    );
    fireEvent.click(screen.getByRole("radio", { name: "Dark" }));
    expect(document.cookie).toContain("site-theme=dark");
  });

  it("writes nothing on a plain visit", () => {
    const write = vi.spyOn(document, "cookie", "set");
    render(
      <SiteThemeProvider defaultTheme="light" enableSystem themeCookie={COOKIE}>
        {bar()}
      </SiteThemeProvider>,
    );
    expect(screen.getByRole("radio", { name: "Light" })).toBeChecked();
    expect(write).not.toHaveBeenCalled();
    expect(document.cookie).not.toContain("site-theme");
  });

  it("writes nothing on a visit that arrives with a cookie", () => {
    document.cookie = "site-theme=dark; Path=/";
    const write = vi.spyOn(document, "cookie", "set");
    const app = (
      <SiteThemeProvider defaultTheme="light" enableSystem themeCookie={COOKIE}>
        {bar()}
      </SiteThemeProvider>
    );
    runSeedOf(app);
    render(app);
    expect(screen.getByRole("radio", { name: "Dark" })).toBeChecked();
    expect(write).not.toHaveBeenCalled();
  });

  it("writes nothing on a visit with a theme stored and no cookie", () => {
    localStorage.setItem("theme", "dark");
    const write = vi.spyOn(document, "cookie", "set");
    render(
      <SiteThemeProvider defaultTheme="light" enableSystem themeCookie={COOKIE}>
        {bar()}
      </SiteThemeProvider>,
    );
    expect(screen.getByRole("radio", { name: "Dark" })).toBeChecked();
    expect(write).not.toHaveBeenCalled();
  });
});

describe("SiteThemeProvider with themeCookie and the settings of an app", () => {
  const withKey = (
    <SiteThemeProvider
      defaultTheme="light"
      storageKey="community-theme"
      themeCookie={COOKIE}
    >
      {bar()}
    </SiteThemeProvider>
  );
  const withoutSystem = (
    <SiteThemeProvider
      defaultTheme="light"
      enableSystem={false}
      themeCookie={COOKIE}
    >
      {bar()}
    </SiteThemeProvider>
  );

  it("paints the theme of the cookie first under a custom storageKey", () => {
    document.cookie = "site-theme=dark; Path=/";
    expect(firstPaintClass(withKey)).toBe("dark");
    expect(localStorage.getItem("community-theme")).toBe("dark");
    expect(localStorage.getItem("theme")).toBeNull();
    render(withKey);
    expect(screen.getByRole("radio", { name: "Dark" })).toBeChecked();
  });

  it("paints the default under a custom storageKey without the prop", () => {
    document.cookie = "site-theme=dark; Path=/";
    expect(
      firstPaintClass(
        <SiteThemeProvider defaultTheme="light" storageKey="community-theme">
          {bar()}
        </SiteThemeProvider>,
      ),
    ).toBe("light");
  });

  it("writes the cookie under a custom storageKey, next to the stored theme", () => {
    const write = vi.spyOn(document, "cookie", "set");
    render(withKey);
    fireEvent.click(screen.getByRole("radio", { name: "Dark" }));
    expect(write).toHaveBeenCalledTimes(1);
    expect(write.mock.calls[0]?.[0]).toMatch(/^site-theme=dark;/);
    expect(localStorage.getItem("community-theme")).toBe("dark");
  });

  it("paints the theme of the cookie first with enableSystem={false}", () => {
    document.cookie = "site-theme=dark; Path=/";
    expect(firstPaintClass(withoutSystem)).toBe("dark");
    expect(localStorage.getItem("theme")).toBe("dark");
  });

  it("ignores a system cookie when the provider has no system theme", () => {
    document.cookie = "site-theme=system; Path=/";
    expect(firstPaintClass(withoutSystem)).toBe("light");
    expect(localStorage.getItem("theme")).toBeNull();
  });

  it("takes a system cookie when the provider has the system theme", () => {
    localStorage.setItem("theme", "dark");
    document.cookie = "site-theme=system; Path=/";
    expect(
      firstPaintClass(
        <SiteThemeProvider
          defaultTheme="dark"
          enableSystem
          themeCookie={COOKIE}
        >
          {bar()}
        </SiteThemeProvider>,
      ),
    ).toBe("light");
    expect(localStorage.getItem("theme")).toBe("system");
  });

  it("writes no system choice when the provider has no system theme", () => {
    const write = vi.spyOn(document, "cookie", "set");
    render(withoutSystem);
    fireEvent.click(screen.getByRole("radio", { name: "Dark" }));
    fireEvent.click(screen.getByRole("radio", { name: "System" }));
    expect(write.mock.calls.map(([text]) => text.split(";")[0])).toEqual([
      "site-theme=dark",
    ]);
  });
});

describe("SiteThemeProvider with themeCookie inside another provider", () => {
  const inner = (
    <SiteThemeProvider defaultTheme="light" enableSystem>
      <SiteThemeProvider themeCookie={COOKIE}>{bar()}</SiteThemeProvider>
    </SiteThemeProvider>
  );

  it("still writes the cookie when the visitor changes the theme", () => {
    const write = vi.spyOn(document, "cookie", "set");
    render(inner);
    fireEvent.click(screen.getByRole("radio", { name: "Dark" }));
    expect(write).toHaveBeenCalledTimes(1);
    expect(write.mock.calls[0]?.[0]).toMatch(/^site-theme=dark;/);
  });

  it("seeds after the script of the outer provider: the storage, not this paint", () => {
    document.cookie = "site-theme=dark; Path=/";
    expect(firstPaintClass(inner)).toBe("light");
    expect(localStorage.getItem("theme")).toBe("dark");
  });
});

describe("themeCookie with a name or domain a cookie cannot hold", () => {
  it.each([
    ["a name with ;", { name: "site-theme; Domain=evil.com" }],
    ["a name with a space", { name: "site theme" }],
    ["a domain with ;", { domain: ".example.com; Secure", name: "site-theme" }],
    [
      "a domain with ,",
      { domain: ".example.com,evil.com", name: "site-theme" },
    ],
  ])("throws on the server for %s", (_label, cookie) => {
    vi.spyOn(console, "error").mockImplementation(() => null);
    expect(() =>
      renderToString(
        <SiteThemeProvider themeCookie={cookie}>
          <span>themed</span>
        </SiteThemeProvider>,
      ),
    ).toThrow(TypeError);
  });

  it("renders with an empty domain, and writes the cookie with none", () => {
    const write = vi.spyOn(document, "cookie", "set");
    render(
      <SiteThemeProvider
        defaultTheme="light"
        enableSystem
        themeCookie={{ domain: "", name: "site-theme" }}
      >
        {bar()}
      </SiteThemeProvider>,
    );
    fireEvent.click(screen.getByRole("radio", { name: "Dark" }));
    expect(write).toHaveBeenCalledWith(
      "site-theme=dark; Max-Age=31536000; Path=/; SameSite=Lax",
    );
  });

  it("writes no cookie with a bad domain", () => {
    vi.spyOn(console, "error").mockImplementation(() => null);
    const write = vi.spyOn(document, "cookie", "set");
    expect(() =>
      render(
        <SiteThemeProvider themeCookie={{ domain: "a;b", name: "site-theme" }}>
          {bar()}
        </SiteThemeProvider>,
      ),
    ).toThrow(TypeError);
    expect(write).not.toHaveBeenCalled();
  });
});
