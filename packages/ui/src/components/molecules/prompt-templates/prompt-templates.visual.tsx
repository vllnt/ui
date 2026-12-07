import { expect, test } from "@playwright/experimental-ct-react";

import { type PromptTemplate, PromptTemplates } from "./prompt-templates";

const TEMPLATES: PromptTemplate[] = [
  {
    category: "Code",
    description: "Review code for bugs and improvements",
    id: "code-review",
    template: "Review this {{language}} code:\n\n{{code}}",
    title: "Code Review",
  },
  {
    category: "Writing",
    description: "Polish a draft",
    id: "writing-polish",
    template: "Polish the following text:\n\n{{text}}",
    title: "Polish writing",
  },
  {
    category: "Analysis",
    description: "Summarize a document",
    id: "summary",
    template: "Summarize the following document in {{count}} bullet points.",
    title: "Summarize",
  },
];

type CardFit = {
  actionInside: boolean;
  cardFits: boolean;
  countClear: boolean;
  id: null | string;
};

test.describe("PromptTemplates Visual", () => {
  test("default", async ({ mount }) => {
    const component = await mount(
      <PromptTemplates
        categories={[
          { name: "Code" },
          { name: "Writing" },
          { name: "Analysis" },
        ]}
        templates={TEMPLATES}
      />,
    );
    await expect(component).toHaveScreenshot("prompt-templates-default.png");
  });

  test("empty", async ({ mount }) => {
    const component = await mount(<PromptTemplates templates={[]} />);
    await expect(component).toHaveScreenshot("prompt-templates-empty.png");
  });

  const CASES = [
    { label: undefined, theme: "light", viewport: 1280, width: 280 },
    { label: undefined, theme: "dark", viewport: 1280, width: 320 },
    { label: undefined, theme: "dark", viewport: 390, width: undefined },
    {
      label: "Use this template in the composer",
      theme: "light",
      viewport: 1280,
      width: 280,
    },
  ] as const;

  for (const { label, theme, viewport, width } of CASES) {
    test(`the action stays inside its card: ${theme}, ${viewport.toString()} px viewport, ${width?.toString() ?? "full"} width${label ? ", long label" : ""}`, async ({
      mount,
      page,
    }) => {
      await page.setViewportSize({ height: 844, width: viewport });
      await page.evaluate((dark) => {
        document.documentElement.classList.toggle("dark", dark);
      }, theme === "dark");
      const component = await mount(
        <PromptTemplates
          labels={{ use: label }}
          style={{ width }}
          templates={TEMPLATES}
        />,
      );
      const fits = await component.evaluate((section): CardFit[] =>
        [...section.querySelectorAll("article")].map((card) => {
          const cardBox = card.getBoundingClientRect();
          const action = card.querySelector("button");
          const count = action?.previousElementSibling;
          const actionBox = action?.getBoundingClientRect();
          const countBox = count?.getBoundingClientRect();
          return {
            actionInside:
              actionBox !== undefined &&
              actionBox.left >= cardBox.left &&
              actionBox.right <= cardBox.right,
            cardFits:
              card.scrollWidth <= card.clientWidth &&
              cardBox.right <= section.getBoundingClientRect().right,
            countClear:
              countBox === undefined ||
              actionBox === undefined ||
              countBox.right <= actionBox.left ||
              countBox.bottom <= actionBox.top,
            id: card.dataset.templateId ?? null,
          };
        }),
      );
      expect(fits.length).toBe(TEMPLATES.length);
      for (const fit of fits) {
        expect(fit).toEqual({
          actionInside: true,
          cardFits: true,
          countClear: true,
          id: fit.id,
        });
      }
      if (label) {
        await expect(
          component.getByRole("button", { name: label }).first(),
        ).toBeVisible();
      }
    });
  }

  test("a wide layout keeps 3 columns, not more", async ({ mount, page }) => {
    await page.setViewportSize({ height: 844, width: 1800 });
    const component = await mount(
      <PromptTemplates style={{ width: 1800 }} templates={TEMPLATES} />,
    );
    const columns = await component
      .locator("article")
      .first()
      .evaluate((card) =>
        card.parentElement
          ? getComputedStyle(card.parentElement).gridTemplateColumns.split(" ")
              .length
          : 0,
      );
    expect(columns).toBe(3);
  });
});
