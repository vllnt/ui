import { getTranslations } from "next-intl/server";
import type { ReactElement, ReactNode } from "react";

import { ComponentCard } from "@/components/component-card";
import { PageShell } from "@/components/page-shell";
import { PlatformSelector } from "@/components/platform-selector";
import { Link, type Locale } from "@/i18n/routing";
import { breadcrumbTrailLd, collectionPageLd } from "@/lib/jsonld";
import {
  type PlatformContext,
  variantQuery,
  withPlatformQuery,
} from "@/lib/platform";
import { registry } from "@/lib/registry";
import { canonical } from "@/lib/seo";
import {
  familyPath,
  getSidebarSections,
  groupedComponents,
} from "@/lib/sidebar-sections";

/** The catalog's own URL. */
export const CATALOG_PATHNAME = "/components";

/**
 * The native catalog's own URL. `/components?platform=native` shows the same
 * list and declares this path as canonical. No component has the name `native`
 * (a test keeps it that way), so the static route never hides a component page.
 */
export const NATIVE_CATALOG_PATHNAME = "/components/native";

const PLATFORMS_BY_NAME = new Map(
  registry.items.map((item) => [item.name, new Set(item.platforms)]),
);

/**
 * The catalog groups, keeping the components that support `platform`.
 *
 * @param platform - platform to keep, or `undefined` for every component
 * @returns The non-empty groups in catalog order
 */
function catalogGroups(platform: PlatformContext) {
  return groupedComponents
    .map((group) => ({
      ...group,
      items: platform
        ? group.items.filter((item) =>
            PLATFORMS_BY_NAME.get(item.name)?.has(platform),
          )
        : group.items,
    }))
    .filter((group) => group.items.length > 0);
}

/**
 * The number of catalog components that support `platform`.
 *
 * @param platform - platform to count, or `undefined` for every component
 * @returns The component count shown in the page intro
 */
export function catalogCount(platform: PlatformContext): number {
  return catalogGroups(platform).reduce(
    (count, group) => count + group.items.length,
    0,
  );
}

/** The component cards, one section per family that has any. */
function CatalogGroups({
  groups,
  locale,
  platform,
}: {
  readonly groups: ReturnType<typeof catalogGroups>;
  readonly locale: Locale;
  readonly platform: PlatformContext;
}) {
  const query = variantQuery(platform);

  return groups.map((group) => (
    <section className="mb-12" key={group.category}>
      <h2 className="text-2xl font-semibold mb-6">
        <Link
          className="hover:underline"
          href={withPlatformQuery(familyPath(group.category), query, platform)}
        >
          {group.label}
        </Link>
      </h2>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {group.items.map((component) => (
          <ComponentCard
            key={component.name}
            locale={locale}
            platform={platform}
            query={query}
            slug={component.name}
          />
        ))}
      </div>
    </section>
  ));
}

/** The box at the end of the catalog that links to the request form. */
function RequestComponentBox({
  description,
  href,
  label,
  title,
}: {
  readonly description: string;
  readonly href: string;
  readonly label: string;
  readonly title: string;
}) {
  return (
    <section className="mt-4 flex flex-col items-center gap-3 rounded-lg border border-dashed bg-card px-6 py-12 text-center">
      <h2 className="text-xl font-semibold">{title}</h2>
      <p className="text-muted-foreground max-w-md">{description}</p>
      <Link
        className="mt-2 inline-flex h-10 items-center rounded-md bg-foreground px-5 text-sm font-medium text-background hover:opacity-90"
        href={href}
      >
        {label}
      </Link>
    </section>
  );
}

type ComponentCatalogProps = {
  /** Visible breadcrumb trail of the page, for its JSON-LD. */
  readonly breadcrumbs: Parameters<typeof breadcrumbTrailLd>[1];
  /** Title and description of the page, for its JSON-LD. */
  readonly collection: {
    readonly description: string;
    readonly title: string;
    readonly url: string;
  };
  readonly heading: string;
  readonly intro: ReactNode;
  readonly locale: Locale;
  /** The page's own unlocalized URL. */
  readonly pathname: typeof CATALOG_PATHNAME | typeof NATIVE_CATALOG_PATHNAME;
  readonly platform: PlatformContext;
  readonly searchable: boolean;
};

/**
 * The component catalog: the component cards by family, filtered to one
 * platform or not, with the platform selector and the request-a-component box.
 * `/components`, its `?platform=` variants and `/components/native` all
 * render it. The page awaits it, so the page stays one server render.
 * The selector's "Native" option links `/components/native`, never its
 * `?platform=native` twin. On `/components/native` the browser URL holds no
 * `?platform=`, so the shell (header, sidebar) renders without one, as it does
 * once the browser reads that URL.
 *
 * @param props - page heading and intro, platform filter and JSON-LD fields
 * @returns The page content inside the site page frame
 */
export async function renderComponentCatalog({
  breadcrumbs,
  collection,
  heading,
  intro,
  locale,
  pathname,
  platform,
  searchable,
}: ComponentCatalogProps): Promise<ReactElement> {
  const [t, common, sections] = await Promise.all([
    getTranslations({ locale, namespace: "pages.components" }),
    getTranslations({ locale, namespace: "common" }),
    getSidebarSections(undefined, locale),
  ]);
  const query = variantQuery(platform);
  const groups = catalogGroups(platform);

  return (
    <PageShell
      jsonLd={[
        breadcrumbTrailLd(locale, breadcrumbs),
        collectionPageLd({
          ...collection,
          items: groups.flatMap((group) =>
            group.items.map((item) => ({
              name: item.title,
              url: canonical(`/components/${item.name}`, locale),
            })),
          ),
        }),
      ]}
      platform={pathname === CATALOG_PATHNAME ? platform : undefined}
      searchable={searchable}
      sections={sections}
    >
      <div className="container mx-auto px-4 py-16 lg:px-8">
        <div className="mb-12">
          <h1 className="text-4xl font-semibold mb-4">{heading}</h1>
          <p className="text-muted-foreground text-lg">{intro}</p>
          <PlatformSelector
            className="mt-6 flex min-h-11 w-fit max-w-full items-center gap-1 overflow-x-auto rounded-md border border-border p-1"
            hrefs={{ native: NATIVE_CATALOG_PATHNAME }}
            includeAll
            pathname={CATALOG_PATHNAME}
            platform={platform}
          />
        </div>

        <CatalogGroups groups={groups} locale={locale} platform={platform} />

        {groups.length === 0 ? (
          <p className="rounded-lg border border-dashed bg-card px-6 py-12 text-center text-muted-foreground">
            {t("noPlatformResults")}
          </p>
        ) : null}

        <RequestComponentBox
          description={t("ctaDescription")}
          href={withPlatformQuery("/request-component", query, platform)}
          label={common("requestComponent")}
          title={t("ctaTitle")}
        />
      </div>
    </PageShell>
  );
}
