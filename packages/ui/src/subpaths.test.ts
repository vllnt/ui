import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import {
  collectSubpaths,
  renderFlatRoot,
  renderSubpath,
} from "../scripts/subpaths";

const componentsIndex = readFileSync(
  join(__dirname, "components/index.ts"),
  "utf8",
);
const rootIndex = readFileSync(join(__dirname, "index.ts"), "utf8");
const subpaths = collectSubpaths(componentsIndex, rootIndex);

function exportedNames(name: string): string[] {
  const subpath = subpaths.find((candidate) => candidate.name === name);
  if (!subpath) throw new Error(`No subpath ${name}`);
  return [
    ...subpath.modules.flatMap(({ names }) =>
      names.map(({ exported }) => exported),
    ),
    ...subpath.types,
  ].sort();
}

describe("subpath exports", () => {
  it("gives every component directory in the barrel one subpath", () => {
    const directories = new Set(
      [...componentsIndex.matchAll(/from "\.\/[a-z]+\/([^/"]+)/g)].map(
        (match) => match[1],
      ),
    );

    expect(subpaths.map(({ name }) => name).sort()).toEqual(
      [...directories, "theme-cookie", "utils"].sort(),
    );
  });

  it("exports each barrel name from exactly one subpath", () => {
    const barrelNames = [
      ...componentsIndex.matchAll(/export (?:type )?\{([^}]*)\}/g),
    ]
      .flatMap((match) => match[1]?.split(",") ?? [])
      .flatMap((name) => {
        const exported = name
          .replace(/^\s*type\s+/, "")
          .split(/\s+as\s+/)
          .at(-1)
          ?.trim();
        return exported ? [exported] : [];
      });
    const subpathNames = subpaths
      .filter(({ name }) => name !== "theme-cookie" && name !== "utils")
      .flatMap(({ name }) => exportedNames(name));

    expect(subpathNames.sort()).toEqual([...new Set(barrelNames)].sort());
  });

  it("keeps runtime and type names apart", () => {
    expect(exportedNames("button")).toEqual([
      "Button",
      "ButtonProps",
      "UnstyledButton",
      "UnstyledButtonProps",
      "buttonVariants",
    ]);
    const button = subpaths.find(({ name }) => name === "button");
    expect(button?.types).toEqual(["ButtonProps", "UnstyledButtonProps"]);
    expect(button?.modules).toEqual([
      {
        names: [
          { exported: "Button", local: "Button" },
          { exported: "buttonVariants", local: "buttonVariants" },
        ],
        specifier: "./components/atoms/button/button",
      },
      {
        names: [{ exported: "UnstyledButton", local: "UnstyledButton" }],
        specifier: "./components/atoms/button/unstyled-button",
      },
    ]);
  });

  it("exports only the current CommandDock API from the root and subpath", () => {
    const flat = renderFlatRoot(
      'export * from "./components/index.js";\n',
      componentsIndex,
      (specifier) => `./${specifier.slice(2)}.js`,
    );

    expect(flat).toContain(
      'export { CommandDock } from "./components/atoms/command-dock/command-dock.js";',
    );
    expect(exportedNames("command-dock")).toEqual([
      "CommandDock",
      "CommandDockAction",
      "CommandDockLabels",
      "CommandDockProps",
      "CommandDockTone",
    ]);
  });

  it("adds utils for cn and cx", () => {
    expect(exportedNames("utils")).toEqual(["cn", "cx"]);
  });

  it("adds theme-cookie for the cookie script and writer, with no React", () => {
    expect(exportedNames("theme-cookie")).toEqual([
      "ThemeCookieOptions",
      "ThemeCookieSeedSettings",
      "themeCookieScript",
      "themeCookieString",
    ]);
    expect(
      subpaths.find(({ name }) => name === "theme-cookie")?.modules,
    ).toEqual([
      {
        names: [
          { exported: "themeCookieScript", local: "themeCookieScript" },
          { exported: "themeCookieString", local: "themeCookieString" },
        ],
        specifier: "./lib/shell-theme-cookie",
      },
    ]);
  });

  it("groups every module of a directory under its subpath", () => {
    expect(
      subpaths
        .find(({ name }) => name === "chart")
        ?.modules.map(({ specifier }) => specifier),
    ).toEqual([
      "./components/organisms/chart/area-chart",
      "./components/organisms/chart/bar-chart",
      "./components/organisms/chart/line-chart",
    ]);
  });

  it("renders re-exports with no client directive and keeps renames", () => {
    const files = renderSubpath(
      {
        modules: [
          {
            names: [
              { exported: "Alias", local: "Original" },
              { exported: "Same", local: "Same" },
            ],
            specifier: "./components/atoms/demo/demo",
          },
        ],
        name: "demo",
        types: ["DemoProps"],
      },
      (specifier) => `../${specifier.slice(2)}.js`,
    );

    expect(files.module).toContain(
      'export { Original as Alias, Same } from "../components/atoms/demo/demo.js";',
    );
    expect(files.module).not.toContain("use client");
    expect(files.declarations).toContain(
      'export { Alias, Same, type DemoProps } from "../index.js";',
    );
  });

  it("flattens the root module to one re-export per component module, in barrel order", () => {
    const flat = renderFlatRoot(
      'export * from "./components/index.js";\nimport { cn } from "./lib/utils.js";\nexport { cn };\n',
      componentsIndex,
      (specifier) => `./${specifier.slice(2)}.js`,
    );

    expect(flat).not.toContain("export *");
    expect(flat).toContain(
      'export { Button, buttonVariants } from "./components/atoms/button/button.js";',
    );
    expect(flat).toContain("export { cn };");
    const reExported = [...flat.matchAll(/^export \{ ([^}]*) \} from/gm)]
      .flatMap((match) => match[1]?.split(", ") ?? [])
      .map((name) => name.split(" as ").at(-1));
    const componentNames = subpaths
      .filter(({ name }) => name !== "theme-cookie" && name !== "utils")
      .flatMap(({ modules }) => modules)
      .flatMap(({ names }) => names.map(({ exported }) => exported));

    expect(new Set(reExported).size).toBe(reExported.length);
    expect(reExported.toSorted()).toEqual(componentNames.toSorted());
    const flatModules = [
      ...flat.matchAll(
        /^export \{[^}]*\} from "\.\/components\/([^"]+)\.js";$/gm,
      ),
    ].map((match) => `./${match[1]}`);
    const barrelModules = [
      ...new Set(
        [...componentsIndex.matchAll(/^export \{([^}]*)\} from "([^"]+)";$/gm)]
          .filter(([, names]) =>
            names?.split(",").some((name) => /^\s*(?!type\s)\w/.test(name)),
          )
          .map((match) => match[2]),
      ),
    ];

    expect(flatModules).toEqual(barrelModules);
  });

  it("refuses a root module without exactly one components star export", () => {
    expect(() => renderFlatRoot("export {};", componentsIndex, String)).toThrow(
      "has 0",
    );
    expect(() =>
      renderFlatRoot(
        'export * from "./components/index.js";\n'.repeat(2),
        componentsIndex,
        String,
      ),
    ).toThrow("has 2");
  });

  it("refuses barrel exports it cannot mirror", () => {
    expect(() =>
      collectSubpaths('export * from "./atoms/button/button";', rootIndex),
    ).toThrow("unsupported export");
    expect(() =>
      collectSubpaths(
        'export { Utils } from "./atoms/utils/utils";',
        rootIndex,
      ),
    ).toThrow('Subpath "utils" is both a component and a library.');
    expect(() =>
      collectSubpaths(`${componentsIndex}\nexport const X = 1;`, rootIndex),
    ).toThrow("unsupported statement");
    expect(() =>
      collectSubpaths('export { Foo } from "../lib/foo";', rootIndex),
    ).toThrow("unsupported export");
    expect(() =>
      collectSubpaths('export { Foo } from "./foo";', rootIndex),
    ).toThrow("unsupported export");
    expect(() => collectSubpaths(componentsIndex, "")).toThrow(
      "no longer exports ./lib/cx.",
    );
    expect(() =>
      collectSubpaths(
        componentsIndex,
        rootIndex.replace('export { cx } from "./lib/cx";', ""),
      ),
    ).toThrow("no longer exports ./lib/cx.");
    expect(() =>
      collectSubpaths(
        componentsIndex,
        rootIndex.replace(/^export .* from "\.\/lib\/utils";$/m, ""),
      ),
    ).toThrow("no longer exports ./lib/utils.");
  });
});

const barrelCopy = JSON.parse(
  readFileSync(join(__dirname, "../scripts/lib/docs-barrel.json"), "utf8"),
) as Record<string, { runtime: Record<string, string>; types: string[] }>;

describe("docs barrel copy (scripts/lib/docs-barrel.json)", () => {
  it("has one entry for each component scripts/api-docs.test.mjs generates a page for", () => {
    const pageTest = readFileSync(
      join(__dirname, "../../../scripts/api-docs.test.mjs"),
      "utf8",
    );
    const pages = pageTest.matchAll(
      /"(?:atoms|molecules|organisms|templates)\/([\w-]+)"/g,
    );
    const directories = [...new Set([...pages].map((page) => page[1]))];
    expect(Object.keys(barrelCopy).sort()).toEqual(directories.sort());
  });

  it.each(Object.entries(barrelCopy))(
    "matches what collectSubpaths gives for %s",
    (name, { runtime, types }) => {
      const subpath = subpaths.find((candidate) => candidate.name === name);
      const names = subpath?.modules.flatMap((module) => module.names) ?? [];
      expect({
        runtime: Object.fromEntries(
          names.map(({ exported, local }) => [local, exported]),
        ),
        types: [...(subpath?.types ?? [])].sort(),
      }).toEqual({ runtime, types: [...types].sort() });
    },
  );
});
