import { expectRendered, test } from "../../../../playwright/ct";

import { ObjectCard } from "../../molecules/object-card/object-card";
import { GroupHull } from "./group-hull";

test.describe("GroupHull Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(
      <GroupHull description="A durable canvas neighborhood for related runtime objects." title="Content lane">
        <ObjectCard kind="Agent" title="Writer" />
        <ObjectCard kind="Artifact" title="Brief" />
      </GroupHull>,
    );

    await expectRendered(page);
  });
});
