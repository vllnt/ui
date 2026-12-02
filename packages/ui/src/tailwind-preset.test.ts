import postcss from "postcss";
import tailwindcss from "tailwindcss";
import { describe, expect, it } from "vitest";

import preset from "./tailwind-preset";

/*
 * The workbench roles of the default theme (issue #768) reach Tailwind as
 * colours with alpha. `composer` reads `--composer-border`; the other names are
 * the role names. The list is the contract: a rename here is a breaking change.
 */

const ROLES: readonly (readonly [className: string, variable: string])[] = [
  ["bg-sidebar", "--sidebar"],
  ["bg-pill", "--pill"],
  ["border-pill-border", "--pill-border"],
  ["border-composer", "--composer-border"],
  ["text-status-needs-you", "--status-needs-you"],
  ["text-status-unread", "--status-unread"],
  ["text-status-failed", "--status-failed"],
  ["text-status-done", "--status-done"],
  ["text-status-ring", "--status-ring"],
];

async function css(classes: readonly string[]): Promise<string> {
  const result = await postcss([
    tailwindcss({
      ...preset,
      content: [{ extension: "html", raw: `<i class="${classes.join(" ")}">` }],
    }),
  ]).process("@tailwind utilities;", { from: undefined });
  return result.css;
}

describe("workbench colours in the published preset", () => {
  it.each(ROLES)("maps %s to oklch(var(%s))", async (className, variable) => {
    const output = await css([className]);
    expect(output).toContain(`oklch(var(${variable}) / var(--tw-`);
  });

  it("takes an alpha modifier", async () => {
    expect(await css(["bg-status-done/50"])).toContain(
      "oklch(var(--status-done) / 0.5)",
    );
  });
});

/*
 * The `exit:` variant styles a popup from the moment ui-sdk starts to close it.
 * ui-sdk writes `data-closed` then, and asks the browser for the popup's
 * animations in the same tick, a frame before React renders
 * `data-state="closed"`. The real-browser proof is `overlay-exit.visual.tsx`.
 */
const EXIT_SELECTOR =
  ":is([data-state=closed], [data-closed]:not([data-open]))";

describe("the exit variant in the published preset", () => {
  it("matches data-state closed and the data-closed that ui-sdk writes first, in one rule", async () => {
    const output = await css(["exit:animate-out"]);

    expect(output).toContain(`.exit\\:animate-out${EXIT_SELECTOR} {`);
    expect(output.split(".exit\\:animate-out")).toHaveLength(2);
    expect(output).toContain("animation-name: exit");
  });

  it.each(["fade-out-0", "zoom-out-95", "slide-out-to-right", "duration-300"])(
    "applies to %s",
    async (name) => {
      expect(await css([`exit:${name}`])).toContain(
        `.exit\\:${name}${EXIT_SELECTOR} {`,
      );
    },
  );

  it("comes after the data-state open classes, which still match until React renders the close", async () => {
    const output = await css([
      "exit:animate-out",
      "data-[state=open]:animate-in",
    ]);

    expect(output.indexOf(".exit\\:animate-out")).toBeGreaterThan(
      output.indexOf(".data-\\[state\\=open\\]\\:animate-in"),
    );
  });
});

/*
 * Flat default theme (issue #768): every shadow step and the large radius
 * steps read theme tokens, so a component's raw `shadow-lg` or `rounded-2xl`
 * follows the theme. The empty shadow token is `0 0 #0000`, not `none`: a
 * `shadow-*` utility writes a list (ring offset, ring, shadow) and `none`
 * would make the whole declaration invalid, focus rings included.
 */
const SHADOWS: readonly (readonly [className: string, variable: string])[] = [
  ["shadow-sm", "--shadow-raised"],
  ["shadow", "--shadow-raised"],
  ["shadow-md", "--shadow-overlay"],
  ["shadow-lg", "--shadow-overlay"],
  ["shadow-xl", "--shadow-floating"],
  ["shadow-2xl", "--shadow-floating"],
];

const RADII = ["rounded-xl", "rounded-2xl", "rounded-3xl"] as const;

describe("flat shadows and radii in the published preset", () => {
  it.each(SHADOWS)("maps %s to var(%s)", async (className, variable) => {
    const output = await css([className]);
    expect(output).toContain(`--tw-shadow: var(${variable})`);
    expect(output).toContain(
      "box-shadow: var(--tw-ring-offset-shadow, 0 0 #0000), var(--tw-ring-shadow, 0 0 #0000), var(--tw-shadow)",
    );
  });

  it.each(RADII)("maps %s to the surface radius", async (className) => {
    expect(await css([className])).toContain(
      "border-radius: var(--radius-surface)",
    );
  });
});
