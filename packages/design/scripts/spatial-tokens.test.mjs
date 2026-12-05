import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

// Spatial S1 (issue #846, docs/foundations/SPATIAL.md §4.1, §4.3, §4.4): depth
// roles with a border and a surface, the three target sizes, press and raise
// motion, and elevation.* deprecated without a value or shape change.

const repositoryRoot = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const readText = (path) => readFileSync(join(repositoryRoot, path), "utf8");
const readJson = (path) => JSON.parse(readText(path));

const tokens = readJson("packages/design/tokens.json");
const penpot = readJson("packages/design/generated/penpot-tokens.json");
/** The `nativeTokens` groups of the generated modules: one JSON literal per group constant. */
const readNativeTokens = (typescript) =>
  Object.fromEntries(
    [...typescript.matchAll(/export const native(\w+)Tokens = (\{[\s\S]*?\n\}) as const;/g)].map(
      ([, group, json]) => [group[0].toLowerCase() + group.slice(1), JSON.parse(json)],
    ),
  );
const native = readNativeTokens(
  readText("packages/ui-core/src/generated/native-tokens.ts") +
    readText("packages/ui-core/src/generated/design-tokens.ts"),
);
const stylesheets = [
  ["themes/default.css", readText("packages/ui/themes/default.css")],
  ["styles.css", readText("packages/ui/styles.css")],
];

/** The step roles and fields of SPATIAL.md §4.1, flat hairline on every step (Q1). */
const steps = {
  "z-0": { border: "{color.border}", role: "base", surface: "{color.background}" },
  "z-1": { border: "{color.border}", role: "raised", surface: "{color.card}" },
  "z-2": { border: "{color.border}", role: "overlay", surface: "{color.popover}" },
  "z-3": { border: "{color.border-strong}", role: "floating", surface: "{color.popover}" },
  "z-4": { border: "{color.border-strong}", role: "modal", surface: "{color.popover}" },
};

/** The text of the `.dark {` block of a stylesheet. */
const darkBlock = (css) => /\n\s*\.dark \{([^}]*)\}/.exec(css)[1];

describe("depth steps", () => {
  it("gives z-0 to z-4 a border, a surface and their role name", () => {
    assert.deepEqual(Object.keys(tokens.depth), Object.keys(steps));
    for (const [step, expected] of Object.entries(steps)) {
      const fields = tokens.depth[step];
      assert.deepEqual(Object.keys(fields).sort(), ["border", "offset", "shadow", "surface", "tint"]);
      assert.equal(fields.border.value, expected.border, step);
      assert.equal(fields.surface.value, expected.surface, step);
      for (const field of Object.values(fields)) {
        assert.ok(field.role.includes(`(${expected.role})`), `${step}: ${field.role}`);
      }
    }
  });

  it("keeps the hairline and pure black: border-strong is border in light, #3a3a3a in dark", () => {
    const strong = tokens.color["border-strong"];
    assert.equal(strong.light, tokens.color.semantic.border.light);
    assert.equal(strong.dark, "0.3485 0 0");
    assert.equal(native.depth.dark["z-3"].border, "#3a3a3a");
    assert.equal(native.depth.light["z-3"].border, native.color.light.border);
    for (const mode of ["light", "dark"]) {
      assert.equal(native.depth[mode]["z-0"].surface, native.color[mode].background);
      assert.equal(native.depth[mode]["z-1"].surface, native.color[mode].card);
      assert.equal(native.depth[mode]["z-4"].surface, native.color[mode].popover);
    }
  });

  for (const [name, css] of stylesheets) {
    it(`declares the depth border and surface in both modes of ${name}`, () => {
      for (const block of [css, darkBlock(css)]) {
        assert.match(block, /--depth-z-0-border: oklch\(var\(--border\)\);/);
        assert.match(block, /--depth-z-1-surface: oklch\(var\(--card\)\);/);
        assert.match(block, /--depth-z-4-border: oklch\(var\(--color-border-strong\)\);/);
      }
      assert.match(darkBlock(css), /--color-border-strong: 0\.3485 0 0;/);
    });
  }

  it("puts the border and surface in the Penpot core set, and border-strong in every mode set", () => {
    for (const [step, expected] of Object.entries(steps)) {
      assert.deepEqual(penpot["vllnt/core"].depth[step].border, { $value: expected.border, $type: "color" });
      assert.deepEqual(penpot["vllnt/core"].depth[step].surface, { $value: expected.surface, $type: "color" });
    }
    for (const theme of ["maia", "paas"]) {
      assert.equal(penpot[`vllnt/${theme}/dark`].color["border-strong"].$value, "#3A3A3A");
      assert.equal(penpot[`vllnt/${theme}/light`].color["border-strong"].$value, "#E5E5E5");
    }
  });

  it("maps each step to native: offset in points, shadow props with an elevation, the glass tint", () => {
    for (const mode of ["light", "dark"]) {
      assert.deepEqual(
        Object.values(native.depth[mode]).map((step) => step.offset),
        [0, 2, 8, 16, 32],
      );
      for (const step of Object.values(native.depth[mode])) {
        assert.equal(step.shadow.elevation, 0, "the flat default has no shadow");
      }
      assert.equal(native.depth[mode]["z-1"].tint, 0.82);
      assert.equal(native.depth[mode]["z-4"].tint, 0.9);
    }
  });
});

describe("target sizes", () => {
  it("adds pointer 24, touch 44 and spatial 60, and keeps min a literal equal to touch", () => {
    const target = tokens.size.target;
    assert.equal(target.pointer.value, "1.5rem");
    assert.equal(target.touch.value, "2.75rem");
    assert.equal(target.spatial.value, "3.75rem");
    // min keeps its published shape (a literal length) and must equal touch.
    assert.equal(target.min.value, "2.75rem");
    assert.equal(target.min.value, target.touch.value);
    assert.deepEqual(penpot["vllnt/core"].size.target.min, { $value: "44", $type: "sizing" });
    assert.deepEqual(native.target, { min: 44, pointer: 24, spatial: 60, touch: 44 });
    for (const [name, value] of [["pointer", "24"], ["touch", "44"], ["spatial", "60"]]) {
      assert.deepEqual(penpot["vllnt/core"].size.target[name], { $value: value, $type: "sizing" });
    }
  });

  for (const [name, css] of stylesheets) {
    it(`declares the targets in ${name}, with --size-target-min still 2.75rem`, () => {
      assert.match(css, /--size-target-min: 2\.75rem;/);
      assert.match(css, /--size-target-pointer: 1\.5rem;/);
      assert.match(css, /--size-target-touch: 2\.75rem;/);
      assert.match(css, /--size-target-spatial: 3\.75rem;/);
    });
  }
});

describe("input mode (S4)", () => {
  /** The declarations of the one rule whose selector is `selector`. */
  const rule = (css, selector) => {
    const escaped = selector.replaceAll(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const blocks = [...css.matchAll(new RegExp(`(?:^|\\n)\\s*${escaped} \\{([^}]*)\\}`, "g"))];
    assert.equal(blocks.length, 1, `one ${selector} rule`);
    return blocks[0][1].match(/--[a-z-]+: [^;]+;/g);
  };
  const coarse = "--size-control-xs: var(--size-target-min);";

  for (const [name, css] of stylesheets) {
    it(`sets --target-min to pointer by default and to touch under a coarse pointer without a known data-input in ${name}`, () => {
      const defaults = css.match(/\n\s*:root \{([^}]*)\}/g).filter((block) => block.includes("--target-min"));
      assert.equal(defaults.length, 1, "one :root rule sets --target-min");
      assert.deepEqual(defaults[0].match(/--[a-z-]+: [^;]+;/g), ["--target-min: var(--size-target-pointer);"]);
      const media = /@media \(pointer: coarse\) \{([\s\S]*?\n\s*\})\n\s*\}/.exec(css)[1];
      // A coarse pointer means touch unless data-input names another mode, so
      // no attribute and an unknown value (data-input="foo") behave the same.
      assert.deepEqual(
        rule(media, ':root:not([data-input="pointer"]):not([data-input="spatial"])'),
        ["--target-min: var(--size-target-touch);", coarse],
      );
    });

    it(`lets data-input="touch" and "spatial" win over the pointer query in ${name}`, () => {
      assert.deepEqual(rule(css, ':root[data-input="touch"]'), ["--target-min: var(--size-target-touch);", coarse]);
      assert.deepEqual(rule(css, ':root[data-input="spatial"]'), ["--target-min: var(--size-target-spatial);", coarse]);
      // pointer is the default, so data-input="pointer" needs no rule of its
      // own; the coarse rule's :not() guard keeps a coarse pointer off it.
      assert.doesNotMatch(css, /:root\[data-input="pointer"\]/);
    });
  }
});

describe("press and raise motion", () => {
  it("uses ease-out on the fast and base durations", () => {
    assert.equal(tokens.motion.press.duration, "{motion.duration.fast}");
    assert.equal(tokens.motion.press.easing, "{motion.easing.enter}");
    assert.equal(tokens.motion.raise.duration, "{motion.duration.base}");
    assert.equal(tokens.motion.raise.easing, "{motion.easing.enter}");
    assert.deepEqual(native.motion.press, { duration: 100, easing: "ease-out" });
    assert.deepEqual(native.motion.raise, { duration: 200, easing: "ease-out" });
  });
});

describe("elevation.*", () => {
  it("keeps its values as plain strings and has a Deprecated note for every step", () => {
    assert.deepEqual(tokens.elevation, {
      none: "none",
      sm: "0 1px 2px rgba(0, 0, 0, 0.05)",
      md: "0 4px 6px -1px rgba(0, 0, 0, 0.1)",
      lg: "0 10px 15px -3px rgba(0, 0, 0, 0.1)",
    });
    for (const name of Object.keys(tokens.elevation)) {
      assert.match(tokens.deprecated[`elevation.${name}`] ?? "", /^Deprecated: /, name);
    }
    assert.match(tokens.deprecated["elevation.sm"], /shadow\.raised/);
    assert.match(tokens.deprecated["elevation.md"], /shadow\.overlay/);
    assert.match(tokens.deprecated["elevation.lg"], /shadow\.overlay/);
  });
});
