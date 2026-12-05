import React, { type ComponentProps, type ReactNode } from "react";

import { MDXContent } from "@vllnt/ui";
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { PageShell } from "@/components/page-shell";
import type { Locale } from "@/i18n/routing";
import {
  designTokens,
  extractDesignGuideSections,
  getDesignGuideMarkdown,
  slugifyHeading,
} from "@/lib/design-guide";
import { jsonLdScript } from "@/lib/jsonld";
import { pageMetadata } from "@/lib/og";
import { canonical } from "@/lib/seo";
import { getSidebarSections } from "@/lib/sidebar-sections";

/** Unknown locales are a 404, not an on-demand render (#932). */
export const dynamicParams = false;

const DESCRIPTION =
  "Canonical VLLNT UI design rules, tokens, component patterns, accessibility expectations, and agent-facing guidance.";

export const dynamic = "force-static";
export const revalidate = 86_400;

type Props = {
  readonly params: Promise<{ locale: Locale }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;

  return pageMetadata({
    locale,
    og: {
      description: DESCRIPTION,
      title: "VLLNT UI Design Guide",
      type: "docs",
    },
    pathname: "/design",
    title: "Design Guide",
  });
}

function getNodeText(children: ReactNode): string {
  return React.Children.toArray(children)
    .map((child) => {
      if (typeof child === "string" || typeof child === "number") {
        return String(child);
      }
      return "";
    })
    .join(" ")
    .trim();
}

function DesignHeadingTwo({ children, ...props }: ComponentProps<"h2">) {
  const id = slugifyHeading(getNodeText(children));

  return (
    <h2
      className="mt-10 scroll-mt-24 text-2xl font-semibold"
      id={id}
      {...props}
    >
      {children}
    </h2>
  );
}

function DesignHeadingThree({ children, ...props }: ComponentProps<"h3">) {
  const id = slugifyHeading(getNodeText(children));

  return (
    <h3 className="mt-8 scroll-mt-24 text-xl font-semibold" id={id} {...props}>
      {children}
    </h3>
  );
}

export default async function DesignPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "pages.design" });
  const markdown = await getDesignGuideMarkdown();
  const sections = extractDesignGuideSections(markdown);
  const semanticColorCount = Object.keys(designTokens.color.semantic).length;
  const spacingCount = Object.keys(designTokens.spacing.scale).length;

  const techArticleLd = {
    "@context": "https://schema.org",
    "@type": "TechArticle",
    about: ["React component library", "design system", "accessibility"],
    author: {
      "@type": "Organization",
      name: "VLLNT",
    },
    description: DESCRIPTION,
    headline: "VLLNT UI Design Guide",
    publisher: {
      "@type": "Organization",
      name: "VLLNT",
    },
    url: canonical("/design", locale),
  };

  return (
    <PageShell sections={await getSidebarSections(undefined, locale)}>
      <script
        dangerouslySetInnerHTML={{ __html: jsonLdScript(techArticleLd) }}
        type="application/ld+json"
      />
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 lg:grid-cols-[minmax(0,1fr)_18rem] lg:px-8">
        <article className="min-w-0">
          <div className="mb-8 border-b border-border pb-8">
            <p className="mb-3 text-sm font-medium text-muted-foreground">
              {t("eyebrow")}
            </p>
            <h1 className="text-4xl font-semibold">{t("title")}</h1>
            <p className="mt-4 max-w-3xl text-lg leading-8 text-muted-foreground">
              {t("description")}
            </p>
          </div>
          <MDXContent
            components={{
              h2: DesignHeadingTwo,
              h3: DesignHeadingThree,
            }}
            content={markdown}
          />
        </article>

        <aside className="lg:sticky lg:top-8 lg:self-start">
          <div className="rounded-lg border border-border bg-card p-4">
            <h2 className="text-sm font-semibold">{t("contents")}</h2>
            <nav aria-label={t("sectionsNavLabel")} className="mt-4">
              <ol className="space-y-2">
                {sections.map((section) => (
                  <li key={section.id}>
                    <a
                      className="text-sm text-muted-foreground hover:text-foreground"
                      href={`#${section.id}`}
                    >
                      {section.title}
                    </a>
                  </li>
                ))}
              </ol>
            </nav>
          </div>

          <div className="mt-4 rounded-lg border border-border bg-card p-4">
            <h2 className="text-sm font-semibold">{t("tokenContract")}</h2>
            <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
              <div>
                <dt className="text-muted-foreground">{t("version")}</dt>
                <dd className="font-medium">{designTokens.version}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">{t("colors")}</dt>
                <dd className="font-medium">{semanticColorCount}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">{t("spacing")}</dt>
                <dd className="font-medium">{spacingCount}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">{t("icons")}</dt>
                <dd className="font-medium">
                  {designTokens.iconography.library}
                </dd>
              </div>
            </dl>
            {/* react-doctor-disable-next-line react-doctor/nextjs-no-a-element -- /r/design.json is a non-localized registry asset, not a page */}
            <a
              className="mt-4 inline-flex min-h-6 items-center text-sm font-medium text-primary underline underline-offset-4"
              href="/r/design.json"
            >
              {t("viewTokensJson")}
            </a>
          </div>
        </aside>
      </div>
    </PageShell>
  );
}
