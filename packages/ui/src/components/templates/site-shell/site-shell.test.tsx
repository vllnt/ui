import { fireEvent, render, screen, within } from "@testing-library/react";
import { ThemeProvider } from "next-themes";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { firstPaintClass } from "../../../__tests__/first-paint-class";
import { stubMatchMedia } from "../../../__tests__/stub-match-media";
import { SiteFooter } from "../../molecules/site-footer/site-footer";
import { SiteThemeProvider } from "../../molecules/site-frame/site-frame";
import { SiteHeader } from "../../organisms/site-header/site-header";

import { SiteShell, type SiteShellProps } from "./site-shell";

const SETTINGS = {
  theme: {
    label: "Theme",
    options: { dark: "Dark", light: "Light", system: "System" },
  },
};

function renderShell(props: Partial<SiteShellProps> = {}) {
  return render(
    <SiteShell
      footer={
        <SiteFooter
          brand="Acme"
          columns={[
            {
              heading: "Product",
              id: "product",
              links: [{ href: "/pricing", label: "Pricing" }],
            },
            {
              heading: "Sites",
              id: "sites",
              links: [
                {
                  external: true,
                  href: "https://docs.example.com",
                  label: "Docs",
                },
              ],
            },
          ]}
          navLabel="Footer"
          otherSite="other site"
          tagline="Tools for builders."
        />
      }
      header={
        <SiteHeader
          brand="Acme"
          homeHref="/"
          items={[{ bar: "tablet", href: "/docs", label: "Docs" }]}
          labels={{
            close: "Close menu",
            home: "Acme home",
            menu: "Menu",
            open: "Open menu",
            primary: "Primary",
          }}
        />
      }
      skipLabel="Skip to content"
      {...props}
    >
      <p>Page text</p>
    </SiteShell>,
  );
}

beforeEach(() => {
  stubMatchMedia(false);
  localStorage.clear();
  document.documentElement.className = "";
});

afterEach(() => {
  vi.restoreAllMocks();
  document.cookie = "site-theme=; Max-Age=0; Path=/";
});

describe("SiteShell landmarks", () => {
  it("has one skip link to #main, before every other focusable element", () => {
    const { container } = renderShell();
    const skips = container.querySelectorAll('a[href="#main"]');
    expect(skips).toHaveLength(1);
    expect(skips[0]).toHaveTextContent("Skip to content");
    expect(container.querySelector("a, button")).toBe(skips[0]);
  });

  it("has one main#main holding the page", () => {
    const { container } = renderShell();
    expect(container.querySelectorAll("main#main")).toHaveLength(1);
    expect(screen.getByRole("main")).toHaveTextContent("Page text");
    expect(screen.getByRole("main")).toHaveAttribute("tabindex", "-1");
  });

  it("has a banner with a labelled navigation before main", () => {
    renderShell();
    const header = screen.getByRole("banner");
    expect(
      within(header).getByRole("navigation", { name: "Primary" }),
    ).toBeInTheDocument();
    expect(
      header.compareDocumentPosition(screen.getByRole("main")) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("puts the footer after main and outside it", () => {
    renderShell();
    const footer = screen.getByRole("contentinfo");
    const main = screen.getByRole("main");
    expect(main).not.toContainElement(footer);
    expect(
      main.compareDocumentPosition(footer) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("gives the footer column titles an h2", () => {
    renderShell();
    const footer = screen.getByRole("contentinfo");
    expect(
      within(footer)
        .getAllByRole("heading", { level: 2 })
        .map((heading) => heading.textContent),
    ).toEqual(["Product", "Sites"]);
  });

  it("marks an external footer link for assistive tech", () => {
    renderShell();
    expect(
      within(screen.getByRole("contentinfo")).getByRole("link", {
        name: /^Docs\s*\(other site\)$/,
      }),
    ).toHaveAttribute("href", "https://docs.example.com");
  });

  it("passes mainClassName to the main element", () => {
    renderShell({ mainClassName: "flex-1" });
    expect(screen.getByRole("main")).toHaveClass("flex-1");
  });
});

describe("SiteShell settings", () => {
  it("renders no theme control without settings", () => {
    renderShell();
    expect(screen.queryByRole("radiogroup")).toBeNull();
  });

  it("renders the theme bar after the footer when settings give a theme", () => {
    renderShell({ settings: SETTINGS });
    const group = screen.getByRole("radiogroup", { name: "Theme" });
    expect(
      screen.getByRole("contentinfo").compareDocumentPosition(group) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(screen.getAllByRole("radio")).toHaveLength(3);
  });
});

describe("SiteShell theme provider", () => {
  it("sets the system theme class on the document", () => {
    renderShell();
    expect(document.documentElement).toHaveClass("light");
  });
});

describe("SiteShell themeCookie", () => {
  it("reads the cookie before the first paint and writes it on a change", () => {
    const write = vi.spyOn(document, "cookie", "set");
    const { container } = renderShell({
      settings: SETTINGS,
      themeCookie: { domain: ".example.com", name: "site-theme" },
    });
    const [seed, provider] = [...container.querySelectorAll("script")];
    expect(seed?.textContent).toContain("site-theme");
    expect(provider?.textContent).not.toContain("document.cookie");
    expect(write).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("radio", { name: "Dark" }));
    expect(write).toHaveBeenCalledTimes(1);
    expect(write).toHaveBeenCalledWith(
      "site-theme=dark; Max-Age=31536000; Path=/; SameSite=Lax; Domain=.example.com",
    );
  });

  it("changes nothing without it: one script and no cookie", () => {
    const write = vi.spyOn(document, "cookie", "set");
    const { container } = renderShell({ settings: SETTINGS });
    expect(container.querySelectorAll("script")).toHaveLength(1);
    fireEvent.click(screen.getByRole("radio", { name: "Dark" }));
    expect(write).not.toHaveBeenCalled();
  });
});

describe("SiteShell themeCookie inside a provider with enableSystem={false}", () => {
  const COOKIE = { name: "site-theme" };

  function nested(onShell: boolean): React.ReactElement {
    return (
      <SiteThemeProvider
        defaultTheme="light"
        enableSystem={false}
        themeCookie={COOKIE}
      >
        <SiteShell
          footer={null}
          header={null}
          settings={SETTINGS}
          skipLabel="Skip to content"
          {...(onShell ? { themeCookie: COOKIE } : {})}
        >
          <p>Page text</p>
        </SiteShell>
      </SiteThemeProvider>
    );
  }

  it("breaks the stored theme when the shell has themeCookie too, as the docs warn", () => {
    document.cookie = "site-theme=system; Path=/";
    firstPaintClass(nested(true));
    expect(localStorage.getItem("theme")).toBe("system");
    document.documentElement.className = "";
    render(nested(true));
    expect(document.documentElement).toHaveClass("system");
    expect(document.documentElement).not.toHaveClass("light");
    expect(screen.getByRole("radio", { name: "System" })).toBeChecked();
  });

  it("writes the cookie twice per change when the shell has themeCookie too", () => {
    const write = vi.spyOn(document, "cookie", "set");
    render(nested(true));
    fireEvent.click(screen.getByRole("radio", { name: "Dark" }));
    expect(write.mock.calls.map(([text]) => text.split(";")[0])).toEqual([
      "site-theme=dark",
      "site-theme=dark",
    ]);
  });

  it("keeps the theme when only the outer provider has themeCookie", () => {
    document.cookie = "site-theme=system; Path=/";
    expect(firstPaintClass(nested(false))).toBe("light");
    expect(localStorage.getItem("theme")).toBeNull();
    const write = vi.spyOn(document, "cookie", "set");
    render(nested(false));
    expect(document.documentElement).toHaveClass("light");
    fireEvent.click(screen.getByRole("radio", { name: "Dark" }));
    expect(write).toHaveBeenCalledTimes(1);
  });
});

describe("SiteShell themeCookie inside a plain next-themes ThemeProvider", () => {
  const COOKIE = { name: "site-theme" };

  function shell(withCookie: boolean): React.ReactElement {
    return (
      <SiteShell
        footer={null}
        header={null}
        settings={SETTINGS}
        skipLabel="Skip to content"
        {...(withCookie ? { themeCookie: COOKIE } : {})}
      >
        <p>Page text</p>
      </SiteShell>
    );
  }

  const plain = (
    <ThemeProvider
      attribute="class"
      defaultTheme="light"
      enableSystem={false}
    >
      {shell(true)}
    </ThemeProvider>
  );

  const replaced = (
    <SiteThemeProvider
      defaultTheme="light"
      enableSystem={false}
      themeCookie={COOKIE}
    >
      {shell(false)}
    </SiteThemeProvider>
  );

  it("breaks the stored theme when the shell has themeCookie, as the docs warn", () => {
    document.cookie = "site-theme=system; Path=/";
    firstPaintClass(plain);
    expect(localStorage.getItem("theme")).toBe("system");
    document.documentElement.className = "";
    render(plain);
    expect(document.documentElement).toHaveClass("system");
    expect(document.documentElement).not.toHaveClass("light");
  });

  it("keeps the theme once a SiteThemeProvider with themeCookie replaces it", () => {
    document.cookie = "site-theme=system; Path=/";
    expect(firstPaintClass(replaced)).toBe("light");
    expect(localStorage.getItem("theme")).toBeNull();
    render(replaced);
    expect(document.documentElement).toHaveClass("light");
  });
});
