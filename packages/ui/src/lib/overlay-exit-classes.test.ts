import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import postcss from "postcss";
import tailwindcss from "tailwindcss";
import { describe, expect, it } from "vitest";

import { animatePlugin } from "../tailwind-animate";

/*
 * A registry install copies component source into an app whose Tailwind config
 * has the animate plugin and no `@vllnt/ui` preset, and the docs site uses the
 * same setup. The exit classes of the overlays have to compile there, so they
 * use Tailwind's own syntax and not a variant that the preset adds.
 * `animatePlugin` makes the CSS of `tailwindcss-animate` 1.0.7, which is what
 * those installs load. The real-browser proof that the exits play is
 * `components/overlay-exit.visual.tsx`.
 */

const COMPONENTS = join(import.meta.dirname, "..", "components");

const EXIT_UTILITY =
  /(?:^|:)(?:animate-out|fade-out-\S+|zoom-out-\S+|slide-out-to-\S+)$/;

/** The class names of the components that run an exit animation. */
function exitClasses(): string[] {
  const names = readdirSync(COMPONENTS, { encoding: "utf8", recursive: true })
    .filter(
      (file) =>
        file.endsWith(".tsx") &&
        !/\.(?:fixture|stories|test|visual)\./.test(file),
    )
    .flatMap((file) =>
      readFileSync(join(COMPONENTS, file), "utf8").split(/[\s"'`]+/),
    )
    .filter((word) => EXIT_UTILITY.test(word));

  return [...new Set(names)].sort();
}

async function compile(classes: readonly string[]): Promise<string> {
  const result = await postcss([
    tailwindcss({
      content: [{ extension: "html", raw: `<i class="${classes.join(" ")}">` }],
      corePlugins: { preflight: false },
      plugins: [animatePlugin],
    }),
  ]).process("@tailwind utilities;", { from: undefined });

  return result.css;
}

/** The selector Tailwind writes for a class name. */
function selectorOf(className: string): string {
  return `.${className.replaceAll(/[^\w-]/g, String.raw`\$&`)}`;
}

describe("the exit classes of the overlays, without the @vllnt/ui preset", () => {
  it("finds the exit classes of every overlay", () => {
    expect(exitClasses()).toEqual(
      expect.arrayContaining([
        "data-[closed]:animate-out",
        "data-[closed]:fade-out-0",
        "data-[closed]:zoom-out-95",
        "data-[closed]:slide-out-to-left-1/2",
      ]),
    );
  });

  it("compiles every one with the animate plugin alone", async () => {
    const classes = exitClasses();
    const output = await compile(classes);

    expect(
      classes.filter((name) => !output.includes(selectorOf(name))),
    ).toEqual([]);
  });

  /*
   * ui-sdk writes `data-closed` before React renders `data-state="closed"`,
   * and asks for the popup's animations during that gap. The
   * `data-[state=open]:` enter classes still match then, with the same
   * specificity as the exit ones, so Tailwind's order decides. These two tests
   * hold the two orders the exit classes rely on.
   */
  it("writes animate-out after animate-in, so the exit wins the tie", async () => {
    const output = await compile([
      "data-[closed]:animate-out",
      "data-[state=open]:animate-in",
    ]);

    expect(
      output.indexOf(selectorOf("data-[closed]:animate-out")),
    ).toBeGreaterThan(
      output.indexOf(selectorOf("data-[state=open]:animate-in")),
    );
  });

  it("gives the exit duration a selector the enter duration cannot tie with", async () => {
    const plain = "data-[closed]:duration-300";
    const exit = "[&[data-closed]:not([data-open])]:duration-300";
    const enter = "data-[state=open]:duration-500";
    const output = await compile([plain, exit, enter]);

    expect(output.indexOf(selectorOf(plain))).toBeLessThan(
      output.indexOf(selectorOf(enter)),
    );
    expect(output).toContain(
      `${selectorOf(exit)}[data-closed]:not([data-open])`,
    );
  });
});
