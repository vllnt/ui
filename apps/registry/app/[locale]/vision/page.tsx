import { MDXContent } from "@vllnt/ui";
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { PageShell } from "@/components/page-shell";
import type { Locale } from "@/i18n/routing";
import { getPageContent } from "@/lib/content";
import { breadcrumbTrailLd, techArticleLd } from "@/lib/jsonld";
import { stripLeadingMarkdownHeading } from "@/lib/markdown";
import { frontmatterPageMetadata } from "@/lib/og";
import { canonical } from "@/lib/seo";
import { getSidebarSections } from "@/lib/sidebar-sections";

/** Unknown locales are a 404, not an on-demand render (#932). */
export const dynamicParams = false;

type Props = {
  readonly params: Promise<{ locale: Locale }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const { frontmatter } = await getPageContent("vision", locale);

  return frontmatterPageMetadata(frontmatter, {
    locale,
    pathname: "/vision",
  });
}

export default async function VisionPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [{ content, frontmatter }, common] = await Promise.all([
    getPageContent("vision", locale),
    getTranslations("common"),
  ]);

  return (
    <PageShell
      jsonLd={[
        breadcrumbTrailLd(
          locale,
          [{ name: frontmatter.title, path: "/vision" }],
          common("home"),
        ),
        techArticleLd({
          description: frontmatter.description,
          inLanguage: locale,
          title: frontmatter.title,
          url: canonical("/vision", locale),
        }),
      ]}
      sections={await getSidebarSections(undefined, locale)}
    >
      <div className="container mx-auto px-4 py-16 lg:px-8">
        <div className="mb-8">
          <h1 className="text-4xl font-semibold mb-4">{frontmatter.title}</h1>
          <p className="text-muted-foreground text-lg">
            {frontmatter.description}
          </p>
        </div>

        <MDXContent content={stripLeadingMarkdownHeading(content)} />
      </div>
    </PageShell>
  );
}
