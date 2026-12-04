import { readFile } from "node:fs/promises";
import path from "node:path";

import { Breadcrumb, MDXContent } from "@vllnt/ui";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Script from "next/script";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { CopyPrompts } from "@/components/copy-prompts";
import { PlatformSelector } from "@/components/platform-selector";
import { PlatformSidebar } from "@/components/platform-sidebar";
import { SetupPromptBox } from "@/components/setup-prompt";
import { type Locale, routing } from "@/i18n/routing";
import { getPageContent } from "@/lib/content";
import { DOCS_PAGES, getDocsPage, getDocsPath } from "@/lib/docs-pages";
import {
  breadcrumbTrailLd,
  jsonLdScriptAttributes,
  techArticleLd,
} from "@/lib/jsonld";
import { stripLeadingMarkdownHeading } from "@/lib/markdown";
import { frontmatterPageMetadata } from "@/lib/og";
import { getPlatform } from "@/lib/platform";
import { canonical, localizePathname } from "@/lib/seo";
import { getSidebarSections } from "@/lib/sidebar-sections";

type Props = {
  params: Promise<{ locale: Locale; platform?: string; slug: string }>;
};

export const revalidate = 86_400;

/** `generateStaticParams` covers every docs page, so an unknown slug is a 404 that no cache stores. */
export const dynamicParams = false;

export function generateStaticParams(): { locale: Locale; slug: string }[] {
  return routing.locales.flatMap((locale) =>
    DOCS_PAGES.map((page) => ({ locale, slug: page.slug })),
  );
}

const ROOT_CHANGELOG_PATH = path.join(
  process.cwd(),
  "..",
  "..",
  "CHANGELOG.md",
);
const PACKAGE_CHANGELOG_PATH = path.join(
  process.cwd(),
  "..",
  "..",
  "packages",
  "ui",
  "CHANGELOG.md",
);

async function readChangelogFile(filePath: string): Promise<string> {
  try {
    const content = await readFile(filePath, "utf8");
    return content.trim();
  } catch {
    return "";
  }
}

async function readChangelog(): Promise<string> {
  const [rootChangelog, packageChangelog] = await Promise.all([
    readChangelogFile(ROOT_CHANGELOG_PATH),
    readChangelogFile(PACKAGE_CHANGELOG_PATH),
  ]);

  return [
    rootChangelog ? `## Repository changelog\n\n${rootChangelog}` : "",
    packageChangelog ? `## Package changelog\n\n${packageChangelog}` : "",
  ]
    .filter(Boolean)
    .join("\n\n");
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { locale, platform: platformParameter, slug } = await props.params;
  const docsPage = getDocsPage(slug);

  if (!docsPage) {
    return {
      title: "Documentation",
    };
  }

  const platform =
    docsPage.slug === "installation"
      ? getPlatform(platformParameter, "web")
      : undefined;
  const contentSlug = platform === "native" ? "native" : docsPage.slug;
  const { frontmatter } = await getPageContent(`docs/${contentSlug}`, locale);

  return frontmatterPageMetadata(frontmatter, {
    locale,
    pathname: getDocsPath(docsPage),
  });
}

export default async function DocsSlugPage(props: Props) {
  const { locale, platform: platformParameter, slug } = await props.params;
  setRequestLocale(locale);

  const docsPage = getDocsPage(slug);

  if (!docsPage) {
    notFound();
  }

  const platform =
    docsPage.slug === "installation"
      ? getPlatform(platformParameter, "web")
      : undefined;
  const contentSlug = platform === "native" ? "native" : docsPage.slug;
  const { content, frontmatter } = await getPageContent(
    `docs/${contentSlug}`,
    locale,
  );
  const contentWithoutDuplicateTitle = stripLeadingMarkdownHeading(content);
  const pageContent =
    docsPage.slug === "changelog"
      ? `${contentWithoutDuplicateTitle}\n\n${await readChangelog()}`
      : contentWithoutDuplicateTitle;
  const docsPath = getDocsPath(docsPage);
  const pageUrl = canonical(docsPath, locale);
  const c = await getTranslations("common");

  return (
    <>
      <Script
        id={`docs-${contentSlug}-json-ld`}
        {...jsonLdScriptAttributes([
          breadcrumbTrailLd(locale, [
            { name: "Docs", path: "/docs" },
            { name: frontmatter.title, path: docsPath },
          ]),
          techArticleLd({
            description: frontmatter.description,
            title: frontmatter.title,
            url: pageUrl,
          }),
        ])}
      />
      <PlatformSidebar
        platform={getPlatform(platformParameter, "all")}
        sections={await getSidebarSections(undefined, locale)}
      />
      <div
        className="min-w-0 flex-1 bg-background"
        data-pagefind-ignore={platformParameter === undefined ? undefined : ""}
        data-slot="page-content"
      >
        <div className="container mx-auto px-4 py-16 lg:px-8">
          <div className="mb-8">
            <Breadcrumb
              className="mb-4 text-muted-foreground"
              items={[
                { href: localizePathname("/", locale), label: c("home") },
                { href: localizePathname("/docs", locale), label: c("docs") },
                { label: frontmatter.title },
              ]}
            />
            <h1 className="text-4xl font-semibold mb-4">{frontmatter.title}</h1>
            <p className="text-muted-foreground text-lg">
              {frontmatter.description}
            </p>
            {docsPage.slug === "installation" ? (
              <PlatformSelector
                className="mt-6 flex min-h-11 w-fit max-w-full items-center gap-1 overflow-x-auto rounded-md border border-border p-1"
                pathname={getDocsPath(docsPage)}
                platform={platform}
              />
            ) : null}
          </div>

          {docsPage.slug === "installation" && platform === "web" ? (
            <SetupPromptBox locale={locale} />
          ) : null}
          <MDXContent content={pageContent} />
          <CopyPrompts
            locale={locale}
            page={{ kind: "docs", pathname: docsPath, platform }}
          />
        </div>
      </div>
    </>
  );
}
