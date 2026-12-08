import { expectRendered, test } from "../../../../playwright/ct";

import { DocumentSiblingNav } from "./document-sibling-nav";

const FOO = { href: "/posts/foo", title: "Why thin clients are back" };
const BAR = { href: "/posts/bar", title: "What we shipped this quarter" };

test.describe("DocumentSiblingNav Visual", () => {
  test("default", async ({ mount }) => {
    const component = await mount(
      <DocumentSiblingNav next={BAR} previous={FOO} />,
    );
    await expectRendered(component);
  });

  test("only-previous", async ({ mount }) => {
    const component = await mount(<DocumentSiblingNav previous={FOO} />);
    await expectRendered(component);
  });

  test("only-next", async ({ mount }) => {
    const component = await mount(<DocumentSiblingNav next={BAR} />);
    await expectRendered(component);
  });

  test("variant-compact", async ({ mount }) => {
    const component = await mount(
      <DocumentSiblingNav next={BAR} previous={FOO} variant="compact" />,
    );
    await expectRendered(component);
  });

  test("variant-with-meta", async ({ mount }) => {
    const component = await mount(
      <DocumentSiblingNav
        next={{ ...BAR, meta: "May 2026" }}
        previous={{ ...FOO, meta: "April 2026" }}
        variant="with-meta"
      />,
    );
    await expectRendered(component);
  });
});
