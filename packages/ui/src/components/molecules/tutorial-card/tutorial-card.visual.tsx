import { expectRendered, test } from "../../../../playwright/ct";

import { TutorialCard } from "./tutorial-card";

test.describe("TutorialCard Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(
      <TutorialCard
        href="#"
        labels={{
          completed: "completed",
          difficulty: { advanced: "Advanced" },
          sectionsCount: "sections",
        }}
        tutorial={{
          description: "A description",
          difficulty: "advanced",
          estimatedTime: "10 min",
          id: "1",
          sectionCount: 0,
          tags: ["example"],
          title: "Example Title",
        }}
      />,
    );
    await expectRendered(page);
  });
});
