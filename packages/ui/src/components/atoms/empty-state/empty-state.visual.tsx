import { expectRendered, test } from "../../../../playwright/ct";

import { EmptyState } from "./empty-state";

test.describe("EmptyState Visual", () => {
  test("default", async ({ mount }) => {
    const component = await mount(
      <EmptyState
        description="Try adjusting your search or filters."
        title="No results found"
      />,
    );
    await expectRendered(component);
  });

  test("size-sm", async ({ mount }) => {
    const component = await mount(
      <EmptyState description="x" size="sm" title="Empty" />,
    );
    await expectRendered(component);
  });

  test("size-lg", async ({ mount }) => {
    const component = await mount(
      <EmptyState
        description="There is nothing here yet. Get started by creating your first item."
        size="lg"
        title="Welcome"
      />,
    );
    await expectRendered(component);
  });
});
