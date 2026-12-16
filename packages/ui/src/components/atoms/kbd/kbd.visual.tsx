import { expectRendered, test } from "../../../../playwright/ct";

import { Kbd } from "./kbd";

test.describe("Kbd Visual", () => {
  test("default", async ({ mount }) => {
    const component = await mount(<Kbd>K</Kbd>);
    await expectRendered(component);
  });

  test("size-sm", async ({ mount }) => {
    const component = await mount(<Kbd size="sm">K</Kbd>);
    await expectRendered(component);
  });

  test("size-lg", async ({ mount }) => {
    const component = await mount(<Kbd size="lg">K</Kbd>);
    await expectRendered(component);
  });

  test("shortcut", async ({ mount }) => {
    const component = await mount(<Kbd shortcut="ctrl+k" />);
    await expectRendered(component);
  });

  test("platform-mac", async ({ mount }) => {
    const component = await mount(<Kbd platform="mac" shortcut="mod+k" />);
    await expectRendered(component);
  });

  test("platform-win", async ({ mount }) => {
    const component = await mount(<Kbd platform="win" shortcut="mod+k" />);
    await expectRendered(component);
  });

  test("variant-bracket", async ({ mount }) => {
    const component = await mount(<Kbd variant="bracket">K</Kbd>);
    await expectRendered(component);
  });

  test("variant-bracket-mac", async ({ mount }) => {
    const component = await mount(
      <Kbd platform="mac" shortcut="mod+k" variant="bracket" />,
    );
    await expectRendered(component);
  });

  test("variant-bracket-win", async ({ mount }) => {
    const component = await mount(
      <Kbd platform="win" shortcut="mod+k" variant="bracket" />,
    );
    await expectRendered(component);
  });
});
