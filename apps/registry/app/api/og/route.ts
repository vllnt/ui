import React from "react";

import { ImageResponse } from "next/og";
import type { NextRequest } from "next/server";
import { getTranslations } from "next-intl/server";
import { z } from "zod";

import { routing } from "@/i18n/routing";
import { getCategoryLabel } from "@/lib/component-categories";
import {
  OG_HOST,
  OG_IMAGE_HEIGHT,
  OG_IMAGE_WIDTH,
  ogCacheControl,
  ogImageParametersSchema,
} from "@/lib/og";
import { getOgSketchKind, type OgSketchKind } from "@/lib/og-sketch-kind";
import { componentCategorySchema } from "@/lib/registry";
import { getLibraryVersion } from "@/lib/stats";

import { loadCardFonts } from "./fonts";
import {
  type CardKind,
  MonolithCard,
  type MonolithCardProps,
} from "./monolith";

type CardParameters = z.infer<typeof ogImageParametersSchema>;

/** The title steps each page type uses. */
const CARD_KIND: Record<CardParameters["type"], CardKind> = {
  component: "item",
  docs: "section",
  home: "home",
  page: "section",
};

const PLATFORM_LABELS: Record<string, string> = {
  native: "Native",
  web: "Web",
};

function parseSearchParameters(
  searchParameters: URLSearchParams,
): Record<string, string> {
  return Object.fromEntries(
    [...searchParameters.entries()].filter(([, value]) => value),
  );
}

/**
 * The facts row: the released version, then, on a component card, its
 * category and platforms. Everything but the version comes from the URL, so
 * one URL always draws the same card.
 *
 * @param parameters - the validated card parameters
 * @returns e.g. ["v0.4.0", "Form", "Web + Native"]
 */
function cardFacts(parameters: CardParameters): string[] {
  const version = `v${getLibraryVersion()}`;
  if (parameters.type !== "component") return [version];
  const category = componentCategorySchema.safeParse(parameters.category);
  const categoryLabel = category.success
    ? getCategoryLabel(category.data)
    : parameters.category;
  const platforms = (parameters.platforms ?? "web")
    .split(",")
    .map((platform) => PLATFORM_LABELS[platform] ?? platform)
    .join(" + ");
  return categoryLabel
    ? [version, categoryLabel, platforms]
    : [version, platforms];
}

/**
 * The sketch a component card draws, from the slug and category in the URL.
 * Other cards, and components no rule matches, keep the text card.
 *
 * @param parameters - the validated card parameters
 * @returns the sketch kind, or `undefined`
 */
function cardSketch(parameters: CardParameters): OgSketchKind | undefined {
  if (parameters.type !== "component" || !parameters.slug) return undefined;
  return getOgSketchKind({
    category: parameters.category,
    name: parameters.slug,
  });
}

async function cardProps(
  parameters: CardParameters,
): Promise<MonolithCardProps> {
  const t = await getTranslations({
    locale: parameters.lang ?? routing.defaultLocale,
    namespace: "shared.ogCard",
  });
  return {
    description: parameters.description,
    eyebrow: t(`eyebrow.${parameters.type}`),
    facts: cardFacts(parameters),
    host: OG_HOST,
    kind: CARD_KIND[parameters.type],
    sketch: cardSketch(parameters),
    title: parameters.title,
  };
}

function formatZodErrors(zodError: z.ZodError): string {
  return zodError.issues
    .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
    .join(", ");
}

function handleError(error: unknown): Response {
  if (error instanceof z.ZodError) {
    return new Response(`Invalid parameters: ${formatZodErrors(error)}`, {
      status: 400,
    });
  }
  return new Response(
    `Failed to generate image: ${error instanceof Error ? error.message : "Unknown error"}`,
    { status: 500 },
  );
}

export async function GET(
  request: NextRequest,
): Promise<ImageResponse | Response> {
  try {
    const { searchParams } = new URL(request.url);
    const parameters = ogImageParametersSchema.parse(
      parseSearchParameters(searchParams),
    );
    const [props, fonts] = await Promise.all([
      cardProps(parameters),
      loadCardFonts(),
    ]);

    return new ImageResponse(React.createElement(MonolithCard, props), {
      fonts,
      headers: { "Cache-Control": ogCacheControl(parameters) },
      height: OG_IMAGE_HEIGHT,
      width: OG_IMAGE_WIDTH,
    });
  } catch (error) {
    return handleError(error);
  }
}
