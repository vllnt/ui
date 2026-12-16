import { createRequire } from "node:module";

import { expect } from "@playwright/experimental-ct-react";

import { expectRendered, test } from "../../../../playwright/ct";

import {
  ConversationThread,
  ConversationHeader,
  ConversationTitle,
  ConversationMessages,
  ConversationEmpty,
  ConversationSuggestions,
  ConversationScrollButton,
  ConversationLoading,
  type ConversationMessage,
} from "./conversation-thread";
import { AgentConversation } from "./conversation-thread.visual.fixture";

const axePath = createRequire(import.meta.url).resolve("axe-core/axe.min.js");

test("visual - empty state with suggestions", async ({ mount, page }) => {
  const component = await mount(
    <ConversationThread messages={[]}>
      <ConversationHeader>
        <ConversationTitle>Assistant</ConversationTitle>
      </ConversationHeader>
      <ConversationMessages>
        <ConversationEmpty>
          <p className="text-muted-foreground text-sm">Start a conversation</p>
          <ConversationSuggestions
            suggestions={["Hello!", "Help me with..."]}
          />
        </ConversationEmpty>
      </ConversationMessages>
    </ConversationThread>,
  );

  await expectRendered(component);
});

test("visual - with messages", async ({ mount, page }) => {
  const messages: ConversationMessage[] = [
    {
      id: "1",
      role: "user",
      content: "What is the capital of France?",
    },
    {
      id: "2",
      role: "assistant",
      content: "The capital of France is Paris.",
      thinking: "The user asks about the capital of France. It is Paris.",
    },
  ];

  const component = await mount(
    <ConversationThread messages={messages}>
      <ConversationHeader>
        <ConversationTitle>Assistant</ConversationTitle>
      </ConversationHeader>
      <ConversationMessages>
        <ConversationEmpty />
        <ConversationScrollButton />
        <ConversationLoading />
      </ConversationMessages>
    </ConversationThread>,
  );

  await expectRendered(component);
});

test("visual - streaming state", async ({ mount, page }) => {
  const messages: ConversationMessage[] = [
    {
      id: "1",
      role: "user",
      content: "Tell me a joke",
    },
    {
      id: "2",
      role: "assistant",
      content: "Why did the chicken cross the road?",
      isStreaming: true,
    },
  ];

  const component = await mount(
    <ConversationThread messages={messages} isStreaming={true}>
      <ConversationHeader>
        <ConversationTitle>Assistant</ConversationTitle>
      </ConversationHeader>
      <ConversationMessages>
        <ConversationEmpty />
        <ConversationScrollButton />
        <ConversationLoading />
      </ConversationMessages>
    </ConversationThread>,
  );

  await expectRendered(component);
});

test("visual - tool calls", async ({ mount, page }) => {
  const messages: ConversationMessage[] = [
    {
      id: "1",
      role: "user",
      content: "Search for docs",
    },
    {
      id: "2",
      role: "assistant",
      content: "Here are the results:",
      toolCalls: [
        { id: "t1", name: "search_docs", input: { query: "auth" } },
      ],
    },
  ];

  const component = await mount(
    <ConversationThread messages={messages}>
      <ConversationHeader>
        <ConversationTitle>Assistant</ConversationTitle>
      </ConversationHeader>
      <ConversationMessages>
        <ConversationEmpty />
        <ConversationScrollButton />
        <ConversationLoading />
      </ConversationMessages>
    </ConversationThread>,
  );

  await expectRendered(component);
});

test("colliding agent IDs preserve focus and open disclosures across frames", async ({
  mount,
}) => {
  const component = await mount(
    <AgentConversation frame="streaming" showComposer />,
  );
  const log = component.getByRole("log", { name: "Conversation messages" });
  await expect(log.getByText(/Utilisez un bouton natif/)).toBeVisible();
  await expect(log.getByRole("link")).toHaveCount(0);

  const toolInput = log.getByText("Tool input", { exact: true });
  await toolInput.click();
  const reasoning = log.getByRole("button", { name: "Reasoned" });
  await reasoning.focus();
  await reasoning.press("Enter");
  await expect(reasoning).toHaveAttribute("aria-expanded", "true");
  await expect(log.getByText(/"motif": "disclosure"/)).toBeVisible();

  await component.update(<AgentConversation frame="settled" showComposer />);
  await expect(reasoning).toBeFocused();
  await expect(reasoning).toHaveAttribute("aria-expanded", "true");
  await expect(
    log.getByText("Verifier le bouton et son lien avec le panneau."),
  ).toBeVisible();
  await expect(log.getByText(/"motif": "disclosure"/)).toBeVisible();
  await expect(log.getByRole("link", { name: /Guide ARIA/ })).toBeVisible();
  await expect(log).toHaveText(
    /Verifier le bouton.*Consulter le guide ARIA.*Indiquez son etat avec aria-expanded.*Guide ARIA/s,
  );

  const composer = component.getByRole("textbox", { name: "Votre message" });
  await composer.fill("Et pour refermer le panneau ?");
  await component.getByRole("button", { name: "Envoyer" }).click();
  await expect(log.getByText("Et pour refermer le panneau ?")).toBeVisible();
  await expect(composer).toHaveValue("");
});

test("the log defers intermediate deltas and exposes the settled answer", async ({
  mount,
  page,
}) => {
  const component = await mount(<AgentConversation frame="streaming" />);
  const session = await page.context().newCDPSession(page);
  try {
    for (const [frame, answer, busy] of [
      ["streaming", "Utilisez un bouton natif.", true],
      ["advancing", "Utilisez un bouton natif. Indiquez son etat", true],
      ["settled", "Utilisez un bouton natif. Indiquez son etat avec aria-expanded.", false],
    ] as const) {
      await component.update(<AgentConversation frame={frame} />);
      await expect(component.getByText(answer, { exact: !busy })).toBeVisible();
      const { nodes } = await session.send("Accessibility.getFullAXTree");
      const log = nodes.find((node) => node.role?.value === "log");
      const liveProperty = log?.properties?.find(({ name }) => name === "live");
      const busyProperty = log?.properties?.find(({ name }) => name === "busy");
      expect(liveProperty?.value.value).toBe("polite");
      expect(Boolean(busyProperty?.value.value)).toBe(busy);
      expect(nodes).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            name: expect.objectContaining({ value: answer }),
            role: expect.objectContaining({ value: "StaticText" }),
          }),
        ]),
      );
    }
  } finally {
    await session.detach();
  }
});

for (const [width, height] of [[1280, 720], [390, 844]] as const) {
  for (const theme of ["light", "dark"] as const) {
    test(`agent layout opens with context at ${width}px in ${theme}`, async ({
      mount,
      page,
    }, testInfo) => {
      await page.setViewportSize({ height, width });
      await page.evaluate((dark) => {
        document.documentElement.classList.toggle("dark", dark);
        document.body.classList.add("bg-background", "p-4");
      }, theme === "dark");
      const component = await mount(<AgentConversation showComposer />);
      for (const target of [
        component.getByText(/Comment rendre un panneau/),
        component.getByRole("button", { name: "Reasoned" }),
        component.getByText(/Utilisez un bouton natif/),
        component.getByRole("textbox", { name: "Votre message" }),
        component.getByRole("button", { name: "Envoyer" }),
      ]) {
        await expect(target).toBeInViewport({ ratio: 1 });
      }
      await page.screenshot({ path: testInfo.outputPath("opening-frame.png") });
    });
  }
}

test("agent layout has one live region and passes axe at 390px", async ({
  mount,
  page,
}) => {
  await page.setViewportSize({ height: 844, width: 390 });
  const component = await mount(
    <AgentConversation frame="streaming" showComposer />,
  );
  await page.addScriptTag({ path: axePath });

  for (const frame of ["streaming", "settled"] as const) {
    await test.step(frame, async () => {
      await component.update(<AgentConversation frame={frame} showComposer />);
      const log = component.getByRole("log");
      const liveRegions = component.locator(
        '[aria-live]:not([aria-live="off"]), [role="alert"], [role="log"], [role="status"]',
      );
      await expect(liveRegions).toHaveCount(1);
      await expect(liveRegions).toHaveAttribute("role", "log");
      await expect(liveRegions).toHaveAttribute("aria-live", "polite");
      expect(
        await log.evaluate((node) => node.scrollWidth - node.clientWidth),
      ).toBe(0);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(390);
      const violations = await component.evaluate(async (element) => {
        const result = await window.axe.run(element, {
          runOnly: {
            type: "tag",
            values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"],
          },
        });
        return result.violations.map(({ id, nodes }) => ({
          id,
          targets: nodes.map(({ target }) => target),
        }));
      });
      expect(violations).toEqual([]);
    });
  }
});
