import { Badge, Breadcrumb, Button, MDXContent } from "@vllnt/ui";
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { ReactNode } from "react";

import { PageShell } from "@/components/page-shell";
import { Link, type Locale } from "@/i18n/routing";
import { getReleaseRecords, type ReleaseRecord } from "@/lib/changelog";
import { breadcrumbTrailLd } from "@/lib/jsonld";
import { pageMetadata } from "@/lib/og";
import { canonical, localizePathname } from "@/lib/seo";
import { getSidebarSections } from "@/lib/sidebar-sections";

/** Unknown locales are a 404, not an on-demand render (#932). */
export const dynamicParams = false;

type Props = {
  readonly params: Promise<{ locale: Locale }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "pages.releases" });

  return pageMetadata({
    locale,
    og: {
      description: t("metaDescription"),
      title: t("metaTitle"),
      type: "docs",
    },
    pathname: "/releases",
  });
}

async function formatComponentDelta(value?: number): Promise<string> {
  const t = await getTranslations("pages.releases");
  if (value === undefined) {
    return t("componentsNotRecorded");
  }
  const delta = value > 0 ? `+${value}` : `${value}`;
  return t("componentDelta", { delta });
}

function ReleaseStat({
  children,
  label,
}: {
  readonly children: ReactNode;
  readonly label: string;
}) {
  return (
    <div className="border border-border p-4">
      <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </dt>
      <dd className="mt-1 text-sm font-medium">{children}</dd>
    </div>
  );
}

async function ReleaseCard({
  isLatest,
  release,
}: {
  readonly isLatest: boolean;
  readonly release: ReleaseRecord;
}) {
  const t = await getTranslations("pages.releases");
  return (
    <article className="border border-border p-6" id={release.anchor}>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <a
              className="inline-flex min-h-6 items-center"
              href={release.url}
              rel="noreferrer"
              target="_blank"
            >
              <Badge>{release.version}</Badge>
            </a>
            {isLatest ? (
              <Badge variant="secondary">{t("whatsNew")}</Badge>
            ) : null}
            {release.date ? (
              <span className="text-sm text-muted-foreground">
                {release.date}
              </span>
            ) : null}
          </div>
          <h2 className="mt-4 text-2xl font-semibold">{release.title}</h2>
          <p className="mt-3 max-w-3xl text-muted-foreground">
            {release.summary}
          </p>
        </div>
        <Button asChild variant="outline">
          <a href={release.url} rel="noreferrer" target="_blank">
            {t("viewOnGithub")}
          </a>
        </Button>
      </div>

      <dl className="mt-6 grid gap-3 sm:grid-cols-3">
        <ReleaseStat label={t("components")}>
          {await formatComponentDelta(release.componentDelta)}
        </ReleaseStat>
        <ReleaseStat label={t("breakingChanges")}>
          {release.breakingChanges}
        </ReleaseStat>
        <ReleaseStat label={t("migration")}>
          {release.migrationUrl ? (
            <a
              className="underline underline-offset-4"
              href={release.migrationUrl}
              rel="noreferrer"
              target="_blank"
            >
              {t("openGuide")}
            </a>
          ) : (
            t("none")
          )}
        </ReleaseStat>
      </dl>

      <details className="mt-6">
        <summary className="min-h-6 cursor-pointer text-sm font-medium">
          {t("fullReleaseNotes")}
        </summary>
        <div className="mt-4">
          <MDXContent content={release.notes} enableMDX={false} />
        </div>
      </details>
    </article>
  );
}

function releaseJsonLdItem(
  release: ReleaseRecord,
  index: number,
  locale: Locale,
) {
  return {
    "@type": "ListItem",
    item: {
      "@type": "SoftwareSourceCode",
      codeRepository: "https://github.com/vllnt/ui",
      ...(release.date ? { datePublished: release.date } : {}),
      name: release.version,
      programmingLanguage: "TypeScript",
      runtimePlatform: "React",
      url: `${canonical("/releases", locale)}#${release.anchor}`,
    },
    position: index + 1,
  };
}

export default async function ReleasesPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [t, common, releases] = await Promise.all([
    getTranslations("pages.releases"),
    getTranslations("common"),
    getReleaseRecords(),
  ]);

  return (
    <PageShell
      jsonLd={[
        breadcrumbTrailLd(locale, [{ name: "Releases", path: "/releases" }]),
        {
          "@context": "https://schema.org",
          "@type": "ItemList",
          itemListElement: releases.map((release, index) =>
            releaseJsonLdItem(release, index, locale),
          ),
          name: "VLLNT UI Releases",
          numberOfItems: releases.length,
        },
      ]}
      sections={await getSidebarSections(undefined, locale)}
    >
      <div className="container mx-auto max-w-5xl px-4 py-16 lg:px-8">
        <Breadcrumb
          className="mb-4 text-muted-foreground"
          items={[
            { href: localizePathname("/", locale), label: common("home") },
            { label: t("heading") },
          ]}
        />
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-medium uppercase tracking-wide text-muted-foreground">
              {t("eyebrow")}
            </p>
            <h1 className="mt-2 text-4xl font-semibold">{t("heading")}</h1>
            <p className="mt-4 max-w-2xl text-lg text-muted-foreground">
              {t("intro")}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline">
              <Link href="/changelog">{t("changelogLink")}</Link>
            </Button>
            <Button asChild variant="outline">
              {/* react-doctor-disable-next-line react-doctor/nextjs-no-a-element -- the Atom feed is a non-localized XML file, not a page */}
              <a href="/atom.xml">{t("atomLink")}</a>
            </Button>
          </div>
        </div>

        <div className="mt-10 space-y-6">
          {releases.map((release, index) => (
            <ReleaseCard
              isLatest={index === 0}
              key={release.anchor}
              release={release}
            />
          ))}
        </div>
      </div>
    </PageShell>
  );
}
