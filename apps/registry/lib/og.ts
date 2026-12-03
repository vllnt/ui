import type { Metadata } from "next";
import { z } from "zod";

import { type Locale, locales } from "@/i18n/locales";
import { ogTypeSchema, type PageFrontmatter } from "@/lib/schemas";
import {
  absoluteUrl,
  alternateOgLocales,
  canonical,
  languageAlternates,
  ogLocale,
} from "@/lib/seo";
import { getLibraryVersion } from "@/lib/stats";

export const OG_IMAGE_WIDTH = 1200;
export const OG_IMAGE_HEIGHT = 630;

/**
 * Revision of the card templates. The image URL carries it next to the
 * library version, and the route serves each URL as immutable: bump it when a
 * template changes between releases so crawlers fetch the new card.
 */
export const OG_CARD_REVISION = "3";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://ui.vllnt.com";

/** The host the card prints, e.g. `ui.vllnt.com`. */
export const OG_HOST = new URL(SITE_URL).host;

export const ogImageParametersSchema = z.object({
  category: z.string().max(100).optional(),
  description: z.string().max(500).optional(),
  /** Locale of the card's own labels; the title and description come localized. */
  lang: z.enum(locales).optional(),
  /** Template revision, read as a cache key. */
  r: z.string().max(20).optional(),
  /** Registry slug of a component card: picks its preview and platforms. */
  slug: z
    .string()
    .max(100)
    .regex(/^[a-z0-9-]+$/u)
    .optional(),
  title: z.string().min(1).max(200).default("VLLNT UI"),
  type: ogTypeSchema.default("page"),
  url: z.string().max(200).optional(),
  /** Library version, read as a cache key (the route prints its own version). */
  v: z.string().max(40).optional(),
});

export type OGImageParametersInput = z.input<typeof ogImageParametersSchema>;

type PageMetadataOptions = {
  locale?: Locale;
  pathname?: string;
};

export function generateOGImageURL(parameters: OGImageParametersInput): string {
  const validated = ogImageParametersSchema.parse(parameters);

  const searchParameters = new URLSearchParams({
    title: validated.title,
    type: validated.type,
    ...(validated.description && { description: validated.description }),
    ...(validated.category && { category: validated.category }),
    ...(validated.url && { url: validated.url }),
    ...(validated.slug && { slug: validated.slug }),
    ...(validated.lang && { lang: validated.lang }),
    r: OG_CARD_REVISION,
    v: getLibraryVersion(),
  });

  return `/api/og?${searchParameters.toString()}`;
}

/**
 * Alternative text of the generated card. A component card names the
 * component and the library version, e.g. "Button component, VLLNT UI v0.4.0".
 *
 * @param parameters - the card parameters
 * @returns the alt text
 */
export function ogImageAlt(parameters: OGImageParametersInput): string {
  const validated = ogImageParametersSchema.parse(parameters);
  return validated.type === "component"
    ? `${validated.title} component, VLLNT UI v${getLibraryVersion()}`
    : validated.title;
}

/** The card image: what the URL draws, and its alt text. */
type CardImage = {
  readonly alt: string;
  readonly parameters: OGImageParametersInput;
};

function defaultCardImage(parameters: OGImageParametersInput): CardImage {
  return { alt: ogImageAlt(parameters), parameters };
}

function generateOGMetadata(
  parameters: OGImageParametersInput,
  options: PageMetadataOptions = {},
  cardImage?: CardImage,
): Metadata["openGraph"] {
  const validated = ogImageParametersSchema.parse(parameters);
  const image = cardImage ?? defaultCardImage(parameters);
  const locale = options.locale ?? "en";
  const url =
    options.pathname === undefined
      ? SITE_URL
      : canonical(options.pathname, locale);
  const ogImageURL = new URL(
    generateOGImageURL(image.parameters),
    SITE_URL,
  ).toString();

  return {
    alternateLocale: alternateOgLocales(locale),
    description: validated.description,
    images: [
      {
        alt: image.alt,
        height: OG_IMAGE_HEIGHT,
        url: ogImageURL,
        width: OG_IMAGE_WIDTH,
      },
    ],
    locale: ogLocale(locale),
    siteName: "VLLNT UI",
    title: validated.title,
    type: "website",
    url,
  };
}

export function generateTwitterMetadata(
  parameters: OGImageParametersInput,
  cardImage?: CardImage,
): Metadata["twitter"] {
  const validated = ogImageParametersSchema.parse(parameters);
  const image = cardImage ?? defaultCardImage(parameters);

  return {
    card: "summary_large_image",
    creator: "@vllnt",
    description: validated.description,
    images: [{ alt: image.alt, url: generateOGImageURL(image.parameters) }],
    site: "@vllnt",
    title: validated.title,
  };
}

type PageMetadataInput = Metadata & {
  /**
   * Path the canonical points at; defaults to `pathname`. When it names
   * another page, the page lists no hreflang alternates: hreflang belongs on
   * canonical pages, and Lighthouse fails a canonical that is another hreflang
   * URL.
   */
  readonly canonicalPath?: string;
  /**
   * What the generated card draws when it differs from the page's social
   * text, e.g. the plain component title instead of a longer SEO title, and a
   * localized alt text.
   */
  readonly card?: {
    readonly alt?: string;
    readonly description?: string;
    readonly title?: string;
  };
  /** A hosted social image that replaces the generated `/api/og` card. */
  readonly image?: { readonly alt: string; readonly src: string };
  readonly locale: Locale;
  /** Social card parameters; `title`/`description` also default the page's. */
  readonly og: OGImageParametersInput;
  /** Path of the page itself (the Open Graph `url`). */
  readonly pathname: string;
};

/**
 * Page metadata with canonical + hreflang alternates and matching Open Graph
 * and Twitter cards. Any other `Metadata` field passes through unchanged.
 */
export function pageMetadata({
  alternates,
  canonicalPath,
  card,
  image,
  locale,
  og,
  pathname,
  ...metadata
}: PageMetadataInput): Metadata {
  const canonicalPathname = canonicalPath ?? pathname;
  const cardParameters = {
    ...og,
    lang: locale,
    ...(card?.title && { title: card.title }),
    ...(card?.description && { description: card.description }),
  };
  const cardImage = {
    alt: card?.alt ?? ogImageAlt(cardParameters),
    parameters: cardParameters,
  };
  const openGraph = generateOGMetadata(og, { locale, pathname }, cardImage);
  const twitter = generateTwitterMetadata(og, cardImage);
  const hostedImage = image
    ? [{ alt: image.alt, url: absoluteUrl(image.src) }]
    : undefined;

  return {
    description: og.description,
    title: og.title,
    ...metadata,
    alternates: {
      canonical: canonical(canonicalPathname, locale),
      languages:
        canonicalPathname === pathname
          ? languageAlternates(pathname)
          : undefined,
      ...alternates,
    },
    openGraph: hostedImage ? { ...openGraph, images: hostedImage } : openGraph,
    twitter: hostedImage ? { ...twitter, images: hostedImage } : twitter,
  };
}

/** Page metadata for an MDX page; the `og` frontmatter overrides the social card. */
export function frontmatterPageMetadata(
  { description, og, seoTitle, title, type }: PageFrontmatter,
  options: { readonly locale: Locale; readonly pathname: string },
): Metadata {
  const documentTitle = seoTitle ?? title;

  return pageMetadata({
    ...options,
    description,
    og: {
      description: og?.description ?? description,
      title: og?.title ?? documentTitle,
      type: og?.type ?? type,
    },
    title: documentTitle,
  });
}
