import { describe, expect, it } from "vitest";

import { contentAlternates } from "./seo";

const SITE = "https://ui.vllnt.com";

describe("contentAlternates", () => {
  it("lists the locales of the copy on a page in one of them", () => {
    expect(contentAlternates("/templates/saas", "en", ["en"])).toEqual({
      languages: {
        en: `${SITE}/templates/saas`,
        "x-default": `${SITE}/templates/saas`,
      },
    });
  });

  it("lists every locale for copy written in all of them", () => {
    expect(contentAlternates("/docs/cli", "fr", ["en", "fr"])).toEqual({
      languages: {
        en: `${SITE}/docs/cli`,
        fr: `${SITE}/fr/docs/cli`,
        "x-default": `${SITE}/docs/cli`,
      },
    });
  });

  it("points a locale without the copy at the default-locale page, with no hreflang", () => {
    expect(contentAlternates("/build/ai-artifacts", "fr", ["en"])).toEqual({
      canonical: `${SITE}/build/ai-artifacts`,
      languages: undefined,
    });
  });
});
