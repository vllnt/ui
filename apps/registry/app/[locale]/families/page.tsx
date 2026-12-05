import { Breadcrumb } from "@vllnt/ui";
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { PageShell } from "@/components/page-shell";
import { PlatformSelector } from "@/components/platform-selector";
import { Link, type Locale } from "@/i18n/routing";
import { breadcrumbTrailLd, collectionPageLd } from "@/lib/jsonld";
import { pageMetadata } from "@/lib/og";
import { getPlatform, variantQuery, withPlatformQuery } from "@/lib/platform";
import { registry } from "@/lib/registry";
import { canonical, localizePathname } from "@/lib/seo";
import {
  familyPath,
  getCategoryDescription,
  getSidebarSections,
  groupedComponents,
} from "@/lib/sidebar-sections";

/** Unknown locales are a 404, not an on-demand render (#932). */
export const dynamicParams = false;

type Props = {
  readonly params: Promise<{ locale: Locale; platform?: string }>;
};

export const revalidate = 86_400;

const PATHNAME = "/families";
const TITLE = "Component families";
const DESCRIPTION =
  "Browse VLLNT UI by family — AI, forms, data, overlays, navigation, content, and more. Every component installs independently with the shadcn CLI.";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;

  return pageMetadata({
    locale,
    og: { description: DESCRIPTION, title: TITLE, type: "page" },
    pathname: PATHNAME,
    title: `${TITLE} — VLLNT UI`,
  });
}

export default async function FamiliesPage({ params }: Props) {
  const { locale, platform: platformParameter } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("pages.families");
  const common = await getTranslations("common");
  const platform = getPlatform(platformParameter);
  const query = variantQuery(platform);
  const platformsByName = new Map(
    registry.items.map((item) => [item.name, new Set(item.platforms)]),
  );
  const visibleGroups = groupedComponents
    .map((group) => ({
      ...group,
      items: group.items.filter((item) =>
        platformsByName.get(item.name)?.has(platform ?? "web"),
      ),
    }))
    .filter((group) => group.items.length > 0);

  return (
    <PageShell
      jsonLd={[
        breadcrumbTrailLd(locale, [
          { name: "Components", path: "/components" },
          { name: "Families", path: PATHNAME },
        ]),
        collectionPageLd({
          description: DESCRIPTION,
          items: groupedComponents.map((group) => ({
            name: `${group.label} components`,
            url: canonical(familyPath(group.category), locale),
          })),
          title: TITLE,
          url: canonical(PATHNAME, locale),
        }),
      ]}
      platform={getPlatform(platformParameter, "all")}
      searchable={platformParameter === undefined}
      sections={await getSidebarSections(undefined, locale)}
    >
      <div className="container mx-auto px-4 py-16 lg:px-8">
        <Breadcrumb
          className="mb-4 text-muted-foreground"
          items={[
            {
              href: withPlatformQuery(
                localizePathname("/", locale),
                query,
                platform,
              ),
              label: common("home"),
            },
            {
              href: withPlatformQuery(
                localizePathname("/components", locale),
                query,
                platform,
              ),
              label: common("components"),
            },
            { label: t("breadcrumb") },
          ]}
        />
        <div className="mb-12">
          <h1 className="text-4xl font-semibold mb-4">{t("title")}</h1>
          <p className="text-muted-foreground text-lg">
            {platform === "native" ? t("nativeDescription") : t("description")}
          </p>
          <p className="text-muted-foreground text-sm mt-2">
            {t("familyCount", { count: visibleGroups.length })}
          </p>
          <PlatformSelector
            className="mt-6 flex min-h-11 w-fit max-w-full items-center gap-1 overflow-x-auto rounded-md border border-border p-1"
            pathname={PATHNAME}
            platform={platform}
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {visibleGroups.map((group) => (
            <Link
              className="group flex flex-col rounded-lg border bg-card p-6 transition-colors hover:border-foreground/20"
              href={withPlatformQuery(
                familyPath(group.category),
                query,
                platform,
              )}
              key={group.category}
            >
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-lg font-semibold transition-colors group-hover:text-foreground">
                  {group.label}
                </span>
                <span className="shrink-0 text-xs text-muted-foreground">
                  {group.items.length}
                </span>
              </div>
              <p className="mt-2 line-clamp-3 text-sm text-muted-foreground">
                {getCategoryDescription(group.category)}
              </p>
            </Link>
          ))}
        </div>
      </div>
    </PageShell>
  );
}
