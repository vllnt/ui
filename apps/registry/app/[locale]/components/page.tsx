import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import type { Locale } from "@/i18n/routing";
import { getPageContent } from "@/lib/content";
import { frontmatterPageMetadata, pageMetadata } from "@/lib/og";
import { getPlatform } from "@/lib/platform";
import { canonical } from "@/lib/seo";

import {
  CATALOG_PATHNAME,
  catalogCount,
  NATIVE_CATALOG_PATHNAME,
  renderComponentCatalog,
} from "./component-catalog";

/** Unknown locales are a 404, not an on-demand render (#932). */
export const dynamicParams = false;

type Props = {
  readonly params: Promise<{ locale: Locale; platform?: string }>;
};

export const revalidate = 86_400;

/**
 * The `?platform=` variants render other content under the same URL, so none
 * of them is canonical. The web variant declares the catalog itself, the
 * native variant declares `/components/native`, which shows the same list.
 */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, platform } = await params;
  const [{ frontmatter }, t] = await Promise.all([
    getPageContent("components", locale),
    getTranslations({ locale, namespace: "pages.components" }),
  ]);

  if (getPlatform(platform, "all") !== "native") {
    return frontmatterPageMetadata(frontmatter, {
      locale,
      pathname: CATALOG_PATHNAME,
    });
  }

  return pageMetadata({
    canonicalPath: NATIVE_CATALOG_PATHNAME,
    locale,
    og: {
      description: t("nativeMetaDescription"),
      title: t("nativeMetaTitle"),
      type: frontmatter.og?.type ?? frontmatter.type,
    },
    pathname: CATALOG_PATHNAME,
  });
}

export default async function ComponentsPage({ params }: Props) {
  const { locale, platform } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("pages.components");
  const selectedPlatform = getPlatform(platform, "all");
  const native = selectedPlatform === "native";
  const intro = t("description", { count: catalogCount(selectedPlatform) });

  return renderComponentCatalog({
    breadcrumbs: [{ name: t("title"), path: CATALOG_PATHNAME }],
    collection: {
      description: native ? t("nativeMetaDescription") : intro,
      title: native ? t("nativeMetaTitle") : t("title"),
      url: canonical(
        native ? NATIVE_CATALOG_PATHNAME : CATALOG_PATHNAME,
        locale,
      ),
    },
    heading: t("title"),
    intro,
    locale,
    pathname: CATALOG_PATHNAME,
    platform: selectedPlatform,
    searchable: platform === undefined,
  });
}
