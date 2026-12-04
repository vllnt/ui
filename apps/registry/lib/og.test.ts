import { describe, expect, it, vi } from "vitest";

// @/i18n/routing pulls next-intl/navigation, which cannot load in the node
// test environment; the module under test needs nothing beyond locale constants.
vi.mock("@/i18n/routing", () => ({
  routing: { defaultLocale: "en", locales: ["en", "fr"] },
}));

import {
  frontmatterPageMetadata,
  generateOGImageURL,
  generateTwitterMetadata,
  OG_CARD_REVISION,
  ogCacheControl,
  ogPlatforms,
  pageMetadata,
} from "./og";
import { getLibraryVersion } from "./stats";

/**
 * The first image of an Open Graph or Twitter `images` field, as `{ alt, url }`.
 *
 * @param images - the metadata field
 * @returns alt text and URL, empty strings when absent
 */
function firstImage(images: unknown): { alt: string; url: string } {
  const first: unknown = Array.isArray(images) ? images[0] : images;
  if (typeof first !== "object" || first === null) return { alt: "", url: "" };
  const alt = "alt" in first && typeof first.alt === "string" ? first.alt : "";
  const url = "url" in first ? String(first.url) : "";
  return { alt, url };
}

describe("pageMetadata", () => {
  it("defaults the page title/description to the social card and localizes URLs", () => {
    const metadata = pageMetadata({
      locale: "fr",
      og: { description: "Desc", title: "Title", type: "page" },
      pathname: "/themes",
    });

    expect(metadata).toMatchObject({
      alternates: {
        canonical: "https://ui.vllnt.com/fr/themes",
        languages: {
          en: "https://ui.vllnt.com/themes",
          fr: "https://ui.vllnt.com/fr/themes",
        },
      },
      description: "Desc",
      openGraph: { title: "Title", url: "https://ui.vllnt.com/fr/themes" },
      title: "Title",
      twitter: { description: "Desc", title: "Title" },
    });
  });

  it("keeps explicit fields, merges alternates, and canonicalizes to canonicalPath", () => {
    const metadata = pageMetadata({
      alternates: { types: { rss: "/rss.xml" } },
      canonicalPath: "/components/button",
      locale: "en",
      og: { title: "Button", type: "component" },
      pathname: "/components/button/playground",
      robots: { follow: true, index: false },
      title: "Button playground",
    });

    expect(metadata).toMatchObject({
      alternates: {
        canonical: "https://ui.vllnt.com/components/button",
        types: { rss: "/rss.xml" },
      },
      openGraph: { url: "https://ui.vllnt.com/components/button/playground" },
      robots: { follow: true, index: false },
      title: "Button playground",
    });
  });
});

describe("pageMetadata canonicalized to another page", () => {
  it("lists no language alternates, so the canonical is not another hreflang URL", () => {
    const metadata = pageMetadata({
      canonicalPath: "/components/button",
      locale: "en",
      og: { title: "Button", type: "component" },
      pathname: "/components/button/playground",
    });

    expect(metadata.alternates?.canonical).toBe(
      "https://ui.vllnt.com/components/button",
    );
    expect(metadata.alternates?.languages).toBeUndefined();
  });
});

describe("pageMetadata image", () => {
  it("replaces the generated card with a hosted image on Open Graph and Twitter", () => {
    const metadata = pageMetadata({
      image: { alt: "A frosted panel", src: "/cards/panel.png" },
      locale: "en",
      og: { description: "Desc", title: "Title", type: "page" },
      pathname: "/articles/panel",
    });
    const hosted = [
      { alt: "A frosted panel", url: "https://ui.vllnt.com/cards/panel.png" },
    ];

    expect(metadata.openGraph).toMatchObject({ images: hosted });
    expect(metadata.twitter).toMatchObject({ images: hosted });
  });

  it("keeps an https image URL as it is", () => {
    const metadata = pageMetadata({
      image: { alt: "Remote", src: "https://cdn.example.com/card.png" },
      locale: "en",
      og: { title: "Title", type: "page" },
      pathname: "/articles/remote",
    });

    expect(metadata.openGraph).toMatchObject({
      images: [{ alt: "Remote", url: "https://cdn.example.com/card.png" }],
    });
  });

  it("keeps the generated /api/og card when there is no image", () => {
    const metadata = pageMetadata({
      locale: "en",
      og: { title: "Plain", type: "page" },
      pathname: "/plain",
    });
    const images =
      metadata.twitter && "images" in metadata.twitter
        ? metadata.twitter.images
        : undefined;

    expect(images).toEqual([
      { alt: "Plain", url: expect.stringContaining("/api/og?title=Plain") },
    ]);
  });
});

describe("generated component card", () => {
  const VERSION = getLibraryVersion();
  const metadata = pageMetadata({
    card: { description: "Click it.", title: "Button" },
    locale: "en",
    og: {
      description: "A long SEO description.",
      platforms: "web,native",
      slug: "button",
      title: "Button for React and React Native",
      type: "component",
    },
    pathname: "/components/button",
  });
  const openGraphImage = firstImage(metadata.openGraph?.images);
  const twitterImage = firstImage(metadata.twitter?.images);

  it("keys the image URL on the library version and the card revision", () => {
    const url = new URL(openGraphImage.url);

    expect(url.pathname).toBe("/api/og");
    expect(url.searchParams.get("v")).toBe(VERSION);
    expect(url.searchParams.get("r")).toBe(OG_CARD_REVISION);
    expect(url.searchParams.get("slug")).toBe("button");
    expect(url.searchParams.get("platforms")).toBe("web,native");
    expect(generateOGImageURL({ title: "Docs", type: "docs" })).toContain(
      `v=${VERSION}`,
    );
  });

  it("draws the card text, not the page's social text", () => {
    const url = new URL(openGraphImage.url);

    expect(url.searchParams.get("title")).toBe("Button");
    expect(url.searchParams.get("description")).toBe("Click it.");
    expect(metadata.openGraph).toMatchObject({
      description: "A long SEO description.",
      title: "Button for React and React Native",
    });
  });

  it("sets the same alt text on og:image and twitter:image", () => {
    const alt = `Button component, VLLNT UI v${VERSION}`;

    expect(openGraphImage.alt).toBe(alt);
    expect(twitterImage.alt).toBe(alt);
    expect(twitterImage.url).toBe(
      new URL(openGraphImage.url).pathname + new URL(openGraphImage.url).search,
    );
  });

  it("takes a localized alt text from the page", () => {
    const localized = pageMetadata({
      card: { alt: "Composant Button, VLLNT UI v0.4.0" },
      locale: "fr",
      og: { slug: "button", title: "Button", type: "component" },
      pathname: "/components/button",
    });

    expect(firstImage(localized.openGraph?.images).alt).toBe(
      "Composant Button, VLLNT UI v0.4.0",
    );
    expect(firstImage(localized.twitter?.images).alt).toBe(
      "Composant Button, VLLNT UI v0.4.0",
    );
    expect(
      new URL(firstImage(localized.openGraph?.images).url).searchParams.get(
        "lang",
      ),
    ).toBe("fr");
  });

  it("declares the 1200×630 card size", () => {
    expect(metadata.openGraph?.images).toMatchObject([
      { height: 630, width: 1200 },
    ]);
  });
});

describe("frontmatterPageMetadata", () => {
  it("lets og frontmatter override only the social card", () => {
    const metadata = frontmatterPageMetadata(
      {
        description: "Page desc",
        og: { title: "Social title" },
        title: "Page title",
        type: "docs",
      },
      { locale: "en", pathname: "/docs" },
    );

    expect(metadata).toMatchObject({
      description: "Page desc",
      openGraph: { description: "Page desc", title: "Social title" },
      title: "Page title",
    });
  });

  it("uses seoTitle for the document and social titles, keeping title for the H1", () => {
    const metadata = frontmatterPageMetadata(
      {
        description: "Page desc",
        seoTitle: "Vision: generative UI | VLLNT UI",
        title: "Vision",
        type: "docs",
      },
      { locale: "en", pathname: "/vision" },
    );

    expect(metadata).toMatchObject({
      openGraph: { title: "Vision: generative UI | VLLNT UI" },
      title: "Vision: generative UI | VLLNT UI",
    });
  });
});

describe("generateTwitterMetadata", () => {
  it("keeps the site-wide attribution that pages lose when they override the layout twitter metadata", () => {
    const twitter = generateTwitterMetadata({
      description: "Honest comparison.",
      title: "VLLNT UI vs shadcn/ui",
      type: "page",
    });

    expect(twitter).toMatchObject({
      card: "summary_large_image",
      creator: "@vllnt",
      site: "@vllnt",
    });
  });

  it("returns an /api/og image for the given parameters", () => {
    const twitter = generateTwitterMetadata({
      title: "Report a bug",
      type: "page",
    });

    const images = twitter && "images" in twitter ? twitter.images : undefined;
    expect(images).toEqual([
      {
        alt: "Report a bug",
        url: expect.stringContaining("/api/og?title=Report+a+bug"),
      },
    ]);
  });
});

describe("ogPlatforms", () => {
  it("writes web first, whatever the registry order", () => {
    expect(ogPlatforms(["native", "web"])).toBe("web,native");
    expect(ogPlatforms(["web"])).toBe("web");
  });
});

describe("ogCacheControl", () => {
  const version = getLibraryVersion();

  it("caches a card for a year when the URL names this revision and version", () => {
    expect(ogCacheControl({ r: OG_CARD_REVISION, v: version })).toBe(
      "public, max-age=31536000, immutable",
    );
  });

  it("caches any other card URL for five minutes only", () => {
    expect(ogCacheControl({ r: "stale", v: version })).toBe(
      "public, max-age=300",
    );
    expect(ogCacheControl({ r: OG_CARD_REVISION, v: "9.9.9" })).toBe(
      "public, max-age=300",
    );
    expect(ogCacheControl({})).toBe("public, max-age=300");
  });
});
