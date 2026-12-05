import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import type { Locale } from "@/i18n/routing";
import { getPageContent } from "@/lib/content";
import { pageMetadata } from "@/lib/og";
import { canonical } from "@/lib/seo";

import {
  CATALOG_PATHNAME,
  catalogCount,
  NATIVE_CATALOG_PATHNAME,
  renderComponentCatalog,
} from "../component-catalog";

/** Unknown locales are a 404, not an on-demand render (#932). */
export const dynamicParams = false;

type Props = {
  readonly params: Promise<{ locale: Locale }>;
};

export const revalidate = 86_400;

/** The native catalog is its own page: self-canonical, with en and fr alternates. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const [{ frontmatter }, t] = await Promise.all([
    getPageContent("components", locale),
    getTranslations({ locale, namespace: "pages.components" }),
  ]);

  return pageMetadata({
    locale,
    og: {
      description: t("nativeMetaDescription"),
      title: t("nativeMetaTitle"),
      type: frontmatter.og?.type ?? frontmatter.type,
    },
    pathname: NATIVE_CATALOG_PATHNAME,
  });
}

/** The components that have a React Native renderer, the same list `/components?platform=native` shows. */
export default async function NativeComponentsPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("pages.components");

  return renderComponentCatalog({
    breadcrumbs: [
      { name: t("title"), path: CATALOG_PATHNAME },
      { name: t("nativeTitle"), path: NATIVE_CATALOG_PATHNAME },
    ],
    collection: {
      description: t("nativeMetaDescription"),
      title: t("nativeMetaTitle"),
      url: canonical(NATIVE_CATALOG_PATHNAME, locale),
    },
    heading: t("nativeTitle"),
    intro: t("nativeIntro", { count: catalogCount("native") }),
    locale,
    pathname: NATIVE_CATALOG_PATHNAME,
    platform: "native",
    searchable: true,
  });
}
