import { render, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { routerAt } from "../../../__tests__/router-adapter";

import { LangProvider } from "./lang-provider";

describe("LangProvider", () => {
  afterEach(() => {
    document.documentElement.removeAttribute("lang");
    window.history.replaceState(null, "", "/");
  });

  it.each([
    {
      element: <LangProvider />,
      lang: "fr",
      name: "from a supported pathname prefix",
      pathname: "/fr/components/button",
    },
    {
      element: <LangProvider defaultLanguage="fr" />,
      lang: "fr",
      name: "from the default language when the pathname has no locale prefix",
      pathname: "/components/button",
    },
    {
      element: (
        <LangProvider defaultLanguage="en" supportedLanguages={["en"]} />
      ),
      lang: "en",
      name: "ignoring unsupported locale prefixes",
      pathname: "/de/components/button",
    },
  ])(
    "sets the document language $name, from the UIProvider pathname",
    async ({ element, lang, pathname }) => {
      render(element, { wrapper: routerAt(pathname) });
      await waitFor(() => {
        expect(document.documentElement).toHaveAttribute("lang", lang);
      });
    },
  );

  it("reads the browser URL with no provider", async () => {
    window.history.replaceState(null, "", "/fr/docs");
    render(<LangProvider />);
    await waitFor(() => {
      expect(document.documentElement).toHaveAttribute("lang", "fr");
    });
  });
});
