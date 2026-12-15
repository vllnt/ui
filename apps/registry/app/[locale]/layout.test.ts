import { describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  no: (): boolean => false,
  yes: (): boolean => true,
}));

vi.mock("@vercel/analytics/next", () =>
  Object.fromEntries([["Analytics", mocks.no]]),
);
vi.mock("@vercel/speed-insights/next", () =>
  Object.fromEntries([["SpeedInsights", mocks.no]]),
);
vi.mock("@vllnt/ui", () =>
  Object.fromEntries([
    ["SidebarProvider", mocks.no],
    ["SiteShell", mocks.no],
    ["ThemePresetProvider", mocks.no],
  ]),
);
vi.mock("@vllnt/ui/adapters/next", () =>
  Object.fromEntries([["NextAdapter", mocks.no]]),
);
vi.mock("@/components/footer/footer", () =>
  Object.fromEntries([["Footer", mocks.no]]),
);
vi.mock("@/components/forwarded-query", () =>
  Object.fromEntries([["ForwardedQueryProvider", mocks.no]]),
);
vi.mock("@/components/header", () =>
  Object.fromEntries([["Header", mocks.no]]),
);
vi.mock("@/components/rybbit-analytics", () =>
  Object.fromEntries([["RybbitAnalytics", mocks.no]]),
);
vi.mock("@/i18n/routing", () => ({
  routing: { defaultLocale: "en", locales: ["en", "fr"] },
}));
vi.mock("@/lib/brand-font", () => ({ brandFont: { variable: "brand-font" } }));
vi.mock("next-intl", () =>
  Object.fromEntries([
    ["NextIntlClientProvider", mocks.no],
    ["hasLocale", mocks.yes],
  ]),
);
vi.mock("next-intl/server", () =>
  Object.fromEntries([
    ["getTranslations", mocks.no],
    ["setRequestLocale", mocks.no],
  ]),
);

import { generateMetadata } from "./layout";

describe("locale layout metadata", () => {
  it.each(["en", "fr"])(
    "describes React Native as published on npm in %s",
    async (locale) => {
      const metadata = await generateMetadata({
        children: undefined,
        params: Promise.resolve({ locale }),
      });

      expect(metadata.description).toContain("React Native renderer on npm");
      expect(metadata.description).not.toMatch(/source-only|experimental/iu);
    },
  );
});
