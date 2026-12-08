import "@vllnt/ui/styles.css";
import "@vllnt/ui/themes/default.css";
import "@vllnt/ui/themes/presets.css";
import "../globals.css";

import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { SidebarProvider, SiteShell, ThemePresetProvider } from "@vllnt/ui";
import { NextAdapter } from "@vllnt/ui/adapters/next";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type React from "react";

import { Footer } from "@/components/footer/footer";
import { ForwardedQueryProvider } from "@/components/forwarded-query";
import { Header } from "@/components/header";
import { RybbitAnalytics } from "@/components/rybbit-analytics";
import { routing } from "@/i18n/routing";
import { brandFont } from "@/lib/brand-font";
import { chunkRecoveryScript } from "@/lib/chunk-reload";
import {
  jsonLdScriptAttributes,
  organizationLd,
  websiteLd,
} from "@/lib/jsonld";
import { alternateOgLocales, languageAlternates, ogLocale } from "@/lib/seo";

type Props = {
  readonly children: React.ReactNode;
  readonly params: Promise<{ locale: string }>;
};

const DEFAULT_SITE_URL = "https://ui.vllnt.com";

/** The site origin from the build environment; a malformed value falls back to the default instead of failing every page render. */
function siteBaseUrl(): URL {
  try {
    return new URL(process.env.NEXT_PUBLIC_SITE_URL ?? DEFAULT_SITE_URL);
  } catch {
    return new URL(DEFAULT_SITE_URL);
  }
}

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale: requestedLocale } = await params;
  const locale = hasLocale(routing.locales, requestedLocale)
    ? requestedLocale
    : routing.defaultLocale;

  return {
    alternates: { languages: languageAlternates("/") },
    applicationName: "VLLNT UI",
    authors: [{ name: "VLLNT", url: "https://github.com/vllnt" }],
    category: "Developer Tools",
    creator: "VLLNT",
    description:
      "The accessible UI design system for AI-first apps: a stable React web renderer and a source-only React Native renderer with machine-readable registry metadata.",
    formatDetection: {
      address: false,
      email: false,
      telephone: false,
    },
    generator: "Next.js",
    keywords: [
      "ui for ai agents",
      "ai agent ui",
      "ai ui components",
      "ai chat ui",
      "ai chat ui react",
      "generative ui",
      "llm ui components",
      "agent-first ui",
      "design system for ai",
      "ai-first design system",
      "react components",
      "react native components",
      "expo components",
      "ui library",
      "component library",
      "tailwind",
      "ui-sdk",
      "shadcn",
      "registry",
      "design system",
      "accessible",
      "typescript",
      "llms.txt",
      "open source",
    ],
    metadataBase: siteBaseUrl(),
    openGraph: {
      alternateLocale: alternateOgLocales(locale),
      locale: ogLocale(locale),
      siteName: "VLLNT UI",
      type: "website",
    },
    publisher: "VLLNT",
    referrer: "origin-when-cross-origin",
    robots: {
      follow: true,
      googleBot: {
        follow: true,
        index: true,
        "max-image-preview": "large",
        "max-snippet": -1,
        "max-video-preview": -1,
      },
      index: true,
    },
    title: "VLLNT UI — Web & React Native UI for AI agents",
    twitter: {
      card: "summary_large_image",
      creator: "@vllnt",
      site: "@vllnt",
    },
  };
}

export default async function LocaleLayout({ children, params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);
  const t = await getTranslations("header");

  return (
    <html className={brandFont.variable} lang={locale} suppressHydrationWarning>
      <head>
        {/* First in <head>: it must be listening before any chunk loads. */}
        <script
          dangerouslySetInnerHTML={{
            __html: chunkRecoveryScript(process.env.SOURCE_COMMIT || undefined),
          }}
        />
        <link
          href="/rss.xml"
          rel="alternate"
          title="VLLNT UI releases"
          type="application/rss+xml"
        />
        <link
          href="/atom.xml"
          rel="alternate"
          title="VLLNT UI releases"
          type="application/atom+xml"
        />
      </head>
      <body className="flex min-h-dvh flex-col">
        {/* Outermost: every library component below links and navigates through Next.js. */}
        <NextAdapter>
          <SidebarProvider>
            <NextIntlClientProvider>
              <ForwardedQueryProvider>
                <ThemePresetProvider />
                <SiteShell
                  footer={<Footer locale={locale} />}
                  header={
                    <div className="sticky top-0 z-50">
                      <Header locale={locale} />
                    </div>
                  }
                  mainClassName="flex flex-1"
                  settings={{
                    theme: {
                      label: t("themeLabel"),
                      options: {
                        dark: t("themeDark"),
                        light: t("themeLight"),
                        system: t("themeSystem"),
                      },
                    },
                  }}
                  skipLabel={t("skipToContent")}
                >
                  <script
                    {...jsonLdScriptAttributes([organizationLd(), websiteLd()])}
                  />
                  {children}
                </SiteShell>
              </ForwardedQueryProvider>
            </NextIntlClientProvider>
          </SidebarProvider>
        </NextAdapter>
        {/* These scripts exist on Vercel's platform; on any other host they 404 on every page. */}
        {process.env.VERCEL === "1" ? (
          <>
            <Analytics />
            <SpeedInsights />
          </>
        ) : null}
        {/* The Rybbit script: a production build sets both variables, any other build renders nothing. */}
        <RybbitAnalytics />
      </body>
    </html>
  );
}
