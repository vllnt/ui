import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  cpSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

// A named type scale: `data-type-scale="marketing"` on the root or on one
// wrapper swaps the heading steps for the subtree. The scale redeclares the
// core variables, so no component changes and an app without the attribute
// keeps the dense app scale.

const repositoryRoot = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const readText = (path) => readFileSync(join(repositoryRoot, path), "utf8");
const readJson = (path) => JSON.parse(readText(path));

const tokens = readJson("packages/design/tokens.json");
const stylesheets = [
  ["themes/default.css", readText("packages/ui/themes/default.css")],
  ["styles.css", readText("packages/ui/styles.css")],
];

/** The ends of each step, from the brief: 36 to 60, 32 to 48, 26 to 36, 22 to 30 and 20 to 24 px. */
const steps = {
  display: { max: "3.75rem", min: "2.25rem" },
  h1: { max: "3rem", min: "2rem" },
  h2: { max: "2.25rem", min: "1.625rem" },
  h3: { max: "1.875rem", min: "1.375rem" },
  h4: { max: "1.5rem", min: "1.25rem" },
};
const selector = ':root[data-type-scale="marketing"], [data-type-scale="marketing"]';
const remToPx = (rem) => Number.parseFloat(rem) * 16;

/** The declarations of the first block that has `selector`, as `{ "--name": "value" }`. */
function declarationsOf(css, blockSelector) {
  const start = css.indexOf(`${blockSelector} {`);
  if (start < 0) return undefined;
  const body = css.slice(css.indexOf("{", start) + 1, css.indexOf("}", start));
  return Object.fromEntries(
    [...body.matchAll(/(--[a-z0-9-]+):\s*([^;]+);/g)].map(([, name, value]) => [name, value.trim()]),
  );
}

/** A `clamp(Arem, Brem + Cvw, Drem)` in px at a viewport width. */
function pixelsAt(value, width) {
  const match = /^clamp\(([\d.]+)rem, ([\d.]+)rem \+ ([\d.]+)vw, ([\d.]+)rem\)$/.exec(value);
  assert.ok(match, `${value} is not a clamp of rem, rem plus vw, and rem.`);
  const [low, base, slope, high] = match.slice(1).map(Number);
  return Math.min(high * 16, Math.max(low * 16, base * 16 + (slope * width) / 100));
}

const generatorInputs = [
  "packages/design/component-contracts.json",
  "packages/design/component-contracts.schema.json",
  "packages/design/scripts/generate-tokens.mjs",
  "packages/design/sources",
  "packages/design/tokens.json",
  "packages/design/tokens.schema.json",
  "packages/ui/styles.css",
  "packages/ui/themes",
];

/** Run the generator in a scratch copy of the repository, after `mutate` edits its `tokens.json`. */
function generateWith(mutate) {
  const root = mkdtempSync(join(tmpdir(), "design-type-scale-"));
  try {
    for (const path of generatorInputs) {
      cpSync(join(repositoryRoot, path), join(root, path), { recursive: true });
    }
    const tokensPath = join(root, "packages/design/tokens.json");
    const edited = JSON.parse(readFileSync(tokensPath, "utf8"));
    mutate(edited.typography.scales.marketing, edited);
    writeFileSync(tokensPath, `${JSON.stringify(edited, null, 2)}\n`);
    const run = spawnSync(process.execPath, ["packages/design/scripts/generate-tokens.mjs"], {
      cwd: root,
      encoding: "utf8",
    });
    return {
      status: run.status,
      stderr: run.stderr,
      styles: readFileSync(join(root, "packages/ui/styles.css"), "utf8"),
    };
  } finally {
    rmSync(root, { force: true, recursive: true });
  }
}

describe("the marketing type scale in tokens.json", () => {
  const marketing = tokens.typography.scales?.marketing;

  it("holds the five heading steps, a 390 to 1280 range, line height 1.2 and heading weight 600", () => {
    assert.deepEqual(marketing?.scale, steps);
    assert.deepEqual(marketing?.viewport, { max: 1280, min: 390 });
    assert.equal(marketing?.lineHeight, "1.2");
    assert.deepEqual(marketing?.fontWeight, { heading: 600 });
  });

  it("names only steps and weights that the core scale has", () => {
    for (const step of Object.keys(marketing?.scale ?? {})) {
      assert.ok(step in tokens.typography.scale, step);
    }
    for (const weight of Object.keys(marketing?.fontWeight ?? {})) {
      assert.ok(weight in tokens.typography.fontWeight, weight);
    }
  });

  it("keeps each step within 2.5 times its min, so text can reach 200% zoom", () => {
    for (const [step, { max, min }] of Object.entries(marketing?.scale ?? {})) {
      assert.ok(remToPx(max) / remToPx(min) <= 2.5, `${step} runs from ${min} to ${max}.`);
    }
  });

  it("leaves the steps it sets to the scale: no product theme sets them", () => {
    for (const [name, theme] of Object.entries(tokens.themes)) {
      for (const step of Object.keys(marketing?.scale ?? {})) {
        assert.equal(theme.typography?.scale?.[step], undefined, `Theme ${name} sets ${step}.`);
      }
    }
  });

  it("is a typography property of the schema", () => {
    const schema = readJson("packages/design/tokens.schema.json");
    assert.ok(schema.properties.typography.properties.scales, "typography.scales is not in the schema.");
    assert.ok(schema.$defs.fluidTypeScale, "fluidTypeScale is not a schema definition.");
  });

  it("is copied to ui-core with the rest of tokens.json", () => {
    assert.equal(readText("packages/ui-core/tokens.json"), readText("packages/design/tokens.json"));
  });
});

for (const [name, css] of stylesheets) {
  describe(`${name} marketing type scale block`, () => {
    const block = declarationsOf(css, selector);

    it("exists, on the root and on any wrapper", () => {
      assert.ok(block, `${name} has no ${selector} block.`);
    });

    it("sets each step to its min at 390px and to its max at 1280px", () => {
      for (const [step, { max, min }] of Object.entries(steps)) {
        const value = block?.[`--font-size-${step}`];
        assert.ok(value, `--font-size-${step} is not in the block.`);
        assert.ok(Math.abs(pixelsAt(value, 390) - remToPx(min)) < 0.1, `${step} at 390: ${value}`);
        assert.ok(Math.abs(pixelsAt(value, 1280) - remToPx(max)) < 0.1, `${step} at 1280: ${value}`);
      }
    });

    it("grows between the ends and holds the ends outside them", () => {
      for (const [step, { max, min }] of Object.entries(steps)) {
        const value = block?.[`--font-size-${step}`];
        const middle = pixelsAt(value, 835);
        assert.ok(middle > remToPx(min) + 1 && middle < remToPx(max) - 1, `${step} at 835: ${middle}`);
        assert.equal(pixelsAt(value, 320), remToPx(min), `${step} at 320`);
        assert.equal(pixelsAt(value, 1920), remToPx(max), `${step} at 1920`);
      }
    });

    it("sets line height 1.2 on each step and heading weight 600, and sets nothing else", () => {
      const expected = {
        "--font-weight-heading": "600",
        ...Object.fromEntries(Object.keys(steps).map((step) => [`--line-height-${step}`, "1.2"])),
      };
      const { sizes, rest } = Object.entries(block ?? {}).reduce(
        (groups, [variable, value]) =>
          variable.startsWith("--font-size-")
            ? { ...groups, sizes: [...groups.sizes, variable] }
            : { ...groups, rest: { ...groups.rest, [variable]: value } },
        { rest: {}, sizes: [] },
      );
      assert.deepEqual(rest, expected);
      assert.deepEqual(sizes.sort(), Object.keys(steps).map((step) => `--font-size-${step}`).sort());
    });

    it("reuses core variable names, so the scale adds no variable", () => {
      const core = new Set([
        ...Object.values(tokens.typography.scale).flatMap((step) => [step.cssVariable, step.lineHeightCssVariable]),
        ...Object.values(tokens.typography.fontWeight).map((weight) => weight.cssVariable),
      ]);
      for (const variable of Object.keys(block ?? {})) {
        assert.ok(core.has(variable), `${variable} is not a core typography variable.`);
      }
    });

    it("leaves the dense app scale on :root", () => {
      const root = declarationsOf(css, ":root");
      assert.equal(root["--font-size-display"], "1.75rem");
      assert.equal(root["--font-size-h1"], "1.25rem");
      assert.equal(root["--font-size-h2"], "0.875rem");
      assert.equal(root["--font-weight-heading"], "500");
      assert.equal(root["--line-height-h1"], "1.3");
    });
  });
}

describe("the generator and the marketing type scale", () => {
  it("writes the scale it reads: a changed max shows in the block", () => {
    const run = generateWith((marketing) => {
      marketing.scale.h1.max = "3.5rem";
    });
    assert.equal(run.status, 0, run.stderr);
    const value = declarationsOf(run.styles, selector)["--font-size-h1"];
    assert.ok(Math.abs(pixelsAt(value, 1280) - 56) < 0.1, value);
    assert.ok(Math.abs(pixelsAt(value, 390) - 32) < 0.1, value);
  });

  const refusals = {
    "a step the core scale lacks": [
      (marketing) => {
        marketing.scale.h7 = { max: "1rem", min: "1rem" };
      },
      /Type scale marketing\.scale\.h7 is not a core type step; use one of display, h1/,
    ],
    "a weight the core lacks": [
      (marketing) => {
        marketing.fontWeight.title = 700;
      },
      /Type scale marketing\.fontWeight\.title is not a core font weight; use one of heading, display/,
    ],
    "a range that is not increasing": [
      (marketing) => {
        marketing.viewport = { max: 390, min: 390 };
      },
      /Type scale marketing\.viewport is 390 to 390; use a min width below the max width\./,
    ],
    "a step that shrinks": [
      (marketing) => {
        marketing.scale.h2 = { max: "1.625rem", min: "2.25rem" };
      },
      /Type scale marketing\.scale\.h2 runs from 2\.25rem down to 1\.625rem; set min at or below max\./,
    ],
    "a size in px": [
      (marketing) => {
        marketing.scale.h3.min = "22px";
      },
      /Type scale marketing\.scale\.h3\.min is "22px"; use a rem length such as "1\.375rem"\./,
    ],
    "a step that grows 3 times": [
      (marketing) => {
        marketing.scale.h3 = { max: "3rem", min: "1rem" };
      },
      /Type scale marketing\.scale\.h3 grows 3 times, from 1rem to 3rem; keep the max within 2\.5 times the min so text can still reach 200% zoom \(WCAG 1\.4\.4\)\./,
    ],
    "a product theme that sets a step the scale sets": [
      (_marketing, source) => {
        source.themes.paas.typography.scale = { h1: { fontSize: "1.5rem" } };
      },
      /Theme paas\.typography\.scale\.h1 sets a heading size that type scale marketing also sets; a product theme is not in a layer, so it would override the scale\. Remove h1 from the theme\./,
    ],
  };

  it("accepts a product theme that sets a step the scale leaves alone", () => {
    const run = generateWith((_marketing, source) => {
      source.themes.paas.typography.scale = { h5: { fontSize: "0.875rem" } };
    });
    assert.equal(run.status, 0, run.stderr);
  });

  for (const [name, [mutate, message]] of Object.entries(refusals)) {
    it(`refuses ${name}, and says what to use`, () => {
      const run = generateWith(mutate);
      assert.notEqual(run.status, 0);
      assert.match(run.stderr, message);
    });
  }
});
