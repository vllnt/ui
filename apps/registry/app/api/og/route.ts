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
  ogImageParametersSchema,
} from "@/lib/og";
import { findComponent } from "@/lib/registry";
import { getLibraryVersion } from "@/lib/stats";
import type { ComponentCategory } from "@/types/registry";

import { loadCardFonts } from "./fonts";
import { MonolithCard, type MonolithCardProps } from "./monolith";

type CardParameters = z.infer<typeof ogImageParametersSchema>;

/**
 * Every card URL carries the library version and the template revision
 * (`v`, `r`), so one URL always draws the same card and caches for a year.
 */
const CACHE_CONTROL = "public, max-age=31536000, immutable";

function parseSearchParameters(
  searchParameters: URLSearchParams,
): Record<string, string> {
  return Object.fromEntries(
    [...searchParameters.entries()].filter(([, value]) => value),
  );
}

/**
 * The facts row: the released version, then, on a component card, its
 * category and platforms.
 *
 * @param parameters - the validated card parameters
 * @returns e.g. ["v0.4.0", "Form", "Web + Native"]
 */
function cardFacts(parameters: CardParameters): string[] {
  const version = `v${getLibraryVersion()}`;
  if (parameters.type !== "component") return [version];
  const component = parameters.slug
    ? findComponent(parameters.slug)
    : undefined;
  const category: ComponentCategory | undefined = component?.category;
  const categoryLabel = category
    ? getCategoryLabel(category)
    : parameters.category;
  const platforms = component?.platforms.includes("native")
    ? "Web + Native"
    : "Web";
  return categoryLabel
    ? [version, categoryLabel, platforms]
    : [version, platforms];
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
      headers: { "Cache-Control": CACHE_CONTROL },
      height: OG_IMAGE_HEIGHT,
      width: OG_IMAGE_WIDTH,
    });
  } catch (error) {
    return handleError(error);
  }
}
