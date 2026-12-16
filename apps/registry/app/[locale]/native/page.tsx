import { permanentRedirect } from "next/navigation";

import type { Locale } from "@/i18n/routing";
import { type PlatformQuery, withPlatformQuery } from "@/lib/platform";
import { localizePathname } from "@/lib/seo";

import { NATIVE_CATALOG_PATHNAME } from "../components/component-catalog";

/** Unknown locales are a 404, not an on-demand render (#932). */
export const dynamicParams = false;

type Props = {
  readonly params: Promise<{ locale: Locale }>;
  readonly searchParams: Promise<PlatformQuery>;
};

/**
 * Old `/native` bookmarks land on the native catalog's own URL in one hop.
 * Other query parameters stay; `platform` goes, since the path names it.
 */
export default async function NativeCatalogRedirect({
  params,
  searchParams,
}: Props) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);

  permanentRedirect(
    withPlatformQuery(
      localizePathname(NATIVE_CATALOG_PATHNAME, locale),
      query,
      "all",
    ),
  );
}
