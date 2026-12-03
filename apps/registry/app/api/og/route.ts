import React from "react";
import { readFile } from "node:fs/promises";
import path from "node:path";

import { ImageResponse } from "next/og";
import type { NextRequest } from "next/server";
import { z } from "zod";

import {
  OG_IMAGE_HEIGHT,
  OG_IMAGE_WIDTH,
  ogImageParametersSchema,
} from "@/lib/og";
import { getOgPreviewKind } from "@/lib/og-preview-kind";
import {
  getTemplate,
  type OGTemplateType,
  truncateText,
} from "@/lib/og-templates";
import { findComponent } from "@/lib/registry";
import { getLibraryVersion } from "@/lib/stats";

import { ComponentCard } from "./component-card";

type ValidatedParameters = z.infer<typeof ogImageParametersSchema>;

function parseSearchParameters(
  searchParameters: URLSearchParams,
): Record<string, string> {
  return Object.fromEntries(
    [...searchParameters.entries()].filter(([, value]) => value),
  );
}

/**
 * Every card URL carries the library version and the template revision
 * (`v`, `r`), so one URL always draws the same card and caches for a year.
 */
const CACHE_CONTROL = "public, max-age=31536000, immutable";

const FONT_DIRECTORY = path.join(process.cwd(), "assets/og");

type SatoriFont = {
  data: ArrayBuffer;
  name: string;
  style: "normal";
  weight: 400 | 700;
};

async function loadFont(
  file: string,
  weight: SatoriFont["weight"],
): Promise<SatoriFont> {
  const buffer = await readFile(path.join(FONT_DIRECTORY, file));
  const data = buffer.buffer.slice(
    buffer.byteOffset,
    buffer.byteOffset + buffer.byteLength,
  );
  return { data, name: "JetBrains Mono", style: "normal", weight };
}

let fonts: Promise<SatoriFont[]> | undefined;

/** The brand font as TTF (satori cannot read woff2), read once per process. */
function loadFonts(): Promise<SatoriFont[]> {
  fonts ??= Promise.all([
    loadFont("JetBrainsMono-Regular.ttf", 400),
    loadFont("JetBrainsMono-Bold.ttf", 700),
  ]);
  return fonts;
}

const h = React.createElement;

function renderTitle(title: string, fontSize: number): React.ReactElement {
  return h(
    "h1",
    {
      style: {
        color: "white",
        fontSize,
        letterSpacing: "-0.03em",
        lineHeight: 1.2,
        margin: 0,
        overflow: "hidden",
        textOverflow: "ellipsis",
        whiteSpace: "nowrap",
        width: "100%",
      },
    },
    title,
  );
}

function renderDescription(text: string): React.ReactElement {
  return h(
    "p",
    {
      style: {
        color: "rgba(255, 255, 255, 0.75)",
        fontSize: 64,
        lineHeight: 1.4,
        marginTop: 83,
      },
    },
    text,
  );
}

function renderMainContent(
  title: string,
  titleSize: number,
  description?: string,
): React.ReactElement {
  return h(
    "div",
    {
      style: {
        display: "flex",
        flex: 1,
        flexDirection: "column",
        justifyContent: "center",
        maxWidth: 1600,
      },
    },
    renderTitle(title, titleSize),
    description ? renderDescription(description) : undefined,
  );
}

function renderFooterLabel(label: string): React.ReactElement {
  return h(
    "span",
    {
      style: {
        color: "rgba(255, 255, 255, 0.5)",
        fontSize: 42,
        letterSpacing: "0.15em",
      },
    },
    label,
  );
}

function renderFooter(footerLabel?: string): React.ReactElement {
  if (!footerLabel) {
    return h("div", { style: { display: "flex" } });
  }
  return h(
    "div",
    {
      style: {
        alignItems: "center",
        display: "flex",
        justifyContent: "flex-end",
        width: "100%",
      },
    },
    renderFooterLabel(footerLabel),
  );
}

const ROOT_STYLE = {
  alignItems: "flex-start",
  backgroundColor: "black",
  color: "white",
  display: "flex",
  flexDirection: "column",
  fontFamily: "JetBrains Mono",
  height: "100%",
  justifyContent: "space-between",
  padding: 120,
  width: "100%",
} as const;

function renderOGElement(
  parameters: ValidatedParameters,
  templateType: OGTemplateType,
): React.ReactElement {
  const template = getTemplate(templateType);
  const displayTitle = truncateText(parameters.title, template.titleMaxLength);
  const displayDescription =
    parameters.description && template.descriptionMaxLength
      ? truncateText(parameters.description, template.descriptionMaxLength)
      : parameters.description;

  return h(
    "div",
    { style: ROOT_STYLE },
    h("div", { style: { display: "flex" } }),
    renderMainContent(displayTitle, template.titleSize, displayDescription),
    renderFooter(template.footerLabel),
  );
}

function renderComponentCard(
  parameters: ValidatedParameters,
): React.ReactElement {
  const component = parameters.slug
    ? findComponent(parameters.slug)
    : undefined;
  const category = component?.category ?? parameters.category;
  const title = parameters.title;

  return h(ComponentCard, {
    category,
    description: parameters.description,
    native: component?.platforms.includes("native") ?? false,
    path: component ? `/components/${component.name}` : undefined,
    preview: {
      kind: getOgPreviewKind({ category, name: component?.name ?? "" }),
      title,
    },
    title,
    version: getLibraryVersion(),
  });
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
    const raw = parseSearchParameters(searchParams);
    const parameters = ogImageParametersSchema.parse(raw);
    const element =
      parameters.type === "component"
        ? renderComponentCard(parameters)
        : renderOGElement(parameters, parameters.type);

    return new ImageResponse(element, {
      fonts: await loadFonts(),
      headers: { "Cache-Control": CACHE_CONTROL },
      height: OG_IMAGE_HEIGHT,
      width: OG_IMAGE_WIDTH,
    });
  } catch (error) {
    return handleError(error);
  }
}
