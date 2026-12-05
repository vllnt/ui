import { expect, type APIRequestContext, test } from "@playwright/test";

/**
 * What Google Search Console checks on every URL of the sitemap: the page
 * answers 200, may be indexed, and declares itself canonical. Also the
 * registry files (crawlable, never indexed), the `/en/...` redirect, the
 * canonical of a query URL and the hreflang of pages whose copy is English only.
 */

const SITE = "https://ui.vllnt.com";
const PRODUCTION_ONLY =
  "Crawls every sitemap URL; only fast enough on a production build. Run with PLAYWRIGHT_BASE_URL against `next start`.";

function sitePath(url: string): string {
  return url.slice(SITE.length) || "/";
}

async function sitemapPaths(request: APIRequestContext): Promise<string[]> {
  const xml = await (await request.get("/sitemap.xml")).text();

  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) =>
    sitePath((match[1] ?? "").replaceAll("&amp;", "&")),
  );
}

function canonicalOf(html: string): string | undefined {
  return /<link rel="canonical" href="([^"]+)"/.exec(html)?.[1];
}

function robotsOf(html: string): string | undefined {
  return /<meta name="robots" content="([^"]+)"/.exec(html)?.[1];
}

function hreflangOf(html: string): Record<string, string> {
  return Object.fromEntries(
    [
      ...html.matchAll(
        /<link rel="alternate" hrefLang="([^"]+)" href="([^"]+)"/g,
      ),
    ].map((match) => [match[1], match[2]]),
  );
}

async function html(request: APIRequestContext, path: string): Promise<string> {
  const response = await request.get(path, {
    headers: { accept: "text/html" },
    maxRedirects: 0,
  });
  expect(response.status(), path).toBe(200);

  return response.text();
}

test.describe("sitemap", () => {
  test("lists no /r/ registry file", async ({ request }) => {
    const paths = await sitemapPaths(request);

    expect(paths.length).toBeGreaterThan(0);
    expect(paths.filter((path) => path.startsWith("/r/"))).toEqual([]);
  });

  test("lists only pages that answer 200, may be indexed and are their own canonical", async ({
    request,
  }) => {
    test.skip(!process.env.PLAYWRIGHT_BASE_URL, PRODUCTION_ONLY);
    test.setTimeout(600_000);
    const paths = await sitemapPaths(request);
    const problems: string[] = [];
    const queue = [...paths];

    await Promise.all(
      Array.from({ length: 4 }, async () => {
        for (let path = queue.shift(); path; path = queue.shift()) {
          const response = await request.get(path, {
            headers: { accept: "text/html" },
            maxRedirects: 0,
          });
          if (response.status() !== 200) {
            problems.push(`${path}: status ${response.status()}`);
            continue;
          }
          if (response.headers()["x-robots-tag"]?.includes("noindex")) {
            problems.push(`${path}: X-Robots-Tag noindex`);
          }
          if (!response.headers()["content-type"]?.includes("html")) continue;
          const body = await response.text();
          if (robotsOf(body)?.includes("noindex")) {
            problems.push(`${path}: noindex`);
          }
          const expected = path === "/" ? SITE : `${SITE}${path}`;
          if (canonicalOf(body) !== expected) {
            problems.push(`${path}: canonical ${canonicalOf(body)}`);
          }
        }
      }),
    );

    expect(problems).toEqual([]);
  });
});

test.describe("registry files", () => {
  for (const path of [
    "/r/button.json",
    "/r/registry.json",
    "/r/native/registry.json",
    "/r/design.json",
  ]) {
    test(`${path} answers 200 with X-Robots-Tag noindex`, async ({
      request,
    }) => {
      test.skip(
        path === "/r/registry.json" && !process.env.PLAYWRIGHT_BASE_URL,
        "next dev answers 500 for a route that a generated public file shadows; production serves the public file.",
      );
      const response = await request.get(path);

      expect(response.status()).toBe(200);
      expect(response.headers()["x-robots-tag"]).toBe("noindex");
    });
  }

  test("keep their Cache-Control", async ({ request }) => {
    test.skip(!process.env.PLAYWRIGHT_BASE_URL, PRODUCTION_ONLY);
    const cacheControl = async (path: string) =>
      (await request.get(path)).headers()["cache-control"];

    expect(await cacheControl("/r/button.json")).toBe("public, max-age=0");
    expect(await cacheControl("/r/registry.json")).toBe("public, max-age=0");
    expect(await cacheControl("/r/native/registry.json")).toBe(
      "s-maxage=31536000",
    );
    expect(await cacheControl("/r/design.json")).toBe(
      "public, max-age=0, s-maxage=86400, stale-while-revalidate=604800",
    );
  });

  test("a page answers without X-Robots-Tag", async ({ request }) => {
    const response = await request.get("/components/button");

    expect(response.headers()["x-robots-tag"]).toBeUndefined();
  });
});

test.describe("default-locale prefix", () => {
  for (const slug of ["ai-artifact", "button"]) {
    test(`/en/components/${slug} redirects permanently to /components/${slug}`, async ({
      request,
    }) => {
      const response = await request.get(`/en/components/${slug}`, {
        maxRedirects: 0,
      });

      expect(response.status()).toBe(308);
      expect(
        new URL(response.headers().location ?? "", "http://x").pathname,
      ).toBe(`/components/${slug}`);
    });
  }
});

test.describe("canonical of a query URL", () => {
  test("/docs/installation?platform=web declares the URL without the query", async ({
    request,
  }) => {
    const body = await html(request, "/docs/installation?platform=web");

    expect(canonicalOf(body)).toBe(`${SITE}/docs/installation`);
  });
});

test.describe("hreflang follows the content language", () => {
  for (const path of ["/templates/next-starter", "/build/ai-artifacts"]) {
    test(`${path} advertises no French version`, async ({ request }) => {
      const body = await html(request, path);

      expect(canonicalOf(body)).toBe(`${SITE}${path}`);
      expect(hreflangOf(body)).toEqual({
        en: `${SITE}${path}`,
        "x-default": `${SITE}${path}`,
      });
    });

    test(`/fr${path}, with English copy, declares the English page canonical`, async ({
      request,
    }) => {
      const body = await html(request, `/fr${path}`);

      expect(canonicalOf(body)).toBe(`${SITE}${path}`);
      expect(hreflangOf(body)).toEqual({});
    });
  }

  test("/fr/components/rating, written in French, keeps both languages", async ({
    request,
  }) => {
    const body = await html(request, "/fr/components/rating");

    expect(hreflangOf(body)).toEqual({
      en: `${SITE}/components/rating`,
      fr: `${SITE}/fr/components/rating`,
      "x-default": `${SITE}/components/rating`,
    });
  });
});
