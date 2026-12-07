import { act, render, waitFor } from "@testing-library/react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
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

  it("hydrates with no provider, then reads the browser URL", async () => {
    const tree = <LangProvider />;
    const container = document.createElement("div");
    container.innerHTML = renderToString(tree);
    document.body.append(container);
    window.history.replaceState(null, "", "/fr/docs");
    const hydrationErrors: unknown[] = [];
    const root = hydrateRoot(container, tree, {
      onRecoverableError: (error) => hydrationErrors.push(error),
    });
    try {
      await waitFor(() => {
        expect(document.documentElement).toHaveAttribute("lang", "fr");
      });
      expect(hydrationErrors).toEqual([]);
    } finally {
      act(() => {
        root.unmount();
      });
      container.remove();
    }
  });
});
