import { readTheme } from "./__tests__/theme-colors";

/*
 * Depth z-3 and z-4 draw `--color-border-strong`, the brighter hairline
 * (issue #846). A theme that sets its own `--border` must set it too, or the
 * top steps keep the default #3a3a3a, which can be darker than the theme's own
 * border (dracula dark has --border 0.42). Light equals the border; dark is
 * never darker than it.
 */

type Rule = {
  readonly declarations: Readonly<Record<string, string>>;
  readonly selector: string;
};

/** Every rule of a stylesheet that declares `--border`. */
function rulesSettingBorder(css: string): Rule[] {
  return [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .map(([, selector = "", body = ""]) => ({
      declarations: Object.fromEntries(
        [...body.matchAll(/--([\w-]+):\s*([^;]+);/g)].map(
          ([, name = "", value = ""]) => [name, value.trim()],
        ),
      ),
      selector: selector.trim().split("\n").at(-1)?.trim() ?? "",
    }))
    .filter((rule) => rule.declarations.border !== undefined);
}

const lightness = (channels: string): number =>
  Number(channels.split(/\s+/)[0]);

describe.each(["default.css", "presets.css", "products.css"])(
  "--color-border-strong in %s",
  (file) => {
    const rules = rulesSettingBorder(readTheme(file));

    it("finds the themes", () => {
      expect(rules.length).toBeGreaterThan(1);
    });

    it.each(rules)(
      "$selector sets it next to --border, never weaker",
      ({ declarations, selector }) => {
        const strong = declarations["color-border-strong"];
        expect(
          strong,
          `${selector} sets --border but not --color-border-strong. Add --color-border-strong: equal to --border in light, --border lightness + 0.08 in dark.`,
        ).toBeDefined();
        if (selector.includes(".dark")) {
          expect(lightness(strong ?? "")).toBeGreaterThan(
            lightness(declarations.border ?? ""),
          );
        } else {
          expect(strong).toBe(declarations.border);
        }
      },
    );
  },
);
