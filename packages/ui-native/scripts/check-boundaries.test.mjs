import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { copyFile, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

test("rejects web package subpaths without rejecting the native/core packages", async () => {
  const directory = await mkdtemp(join(tmpdir(), "native-boundary-test-"));
  try {
    await mkdir(join(directory, "scripts"));
    await mkdir(join(directory, "src"));
    const script = join(directory, "scripts/check-boundaries.mjs");
    await copyFile(new URL("./check-boundaries.mjs", import.meta.url), script);
    for (const specifier of ["@vllnt/ui", "@vllnt/ui/styles.css", "@vllnt/ui/themes/default.css"]) {
      await writeFile(join(directory, "src/example.ts"), `import '${specifier}';\n`);
      const result = spawnSync(process.execPath, [script], { encoding: "utf8" });
      assert.equal(result.status, 1, specifier);
      assert.match(result.stderr, /Native renderer boundary check failed/);
    }
    await writeFile(join(directory, "src/example.ts"), 'import "@vllnt/ui-core";\nimport "@vllnt/ui-native";\n');
    const result = spawnSync(process.execPath, [script], { encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
  } finally {
    await rm(directory, { force: true, recursive: true });
  }
});

test("rejects 3D and SVG packages by import specifier, and lets a comment name them", async () => {
  const directory = await mkdtemp(join(tmpdir(), "native-boundary-test-"));
  try {
    await mkdir(join(directory, "scripts"));
    await mkdir(join(directory, "src"));
    const script = join(directory, "scripts/check-boundaries.mjs");
    await copyFile(new URL("./check-boundaries.mjs", import.meta.url), script);
    const run = async (source) => {
      await writeFile(join(directory, "src/example.ts"), source);
      return spawnSync(process.execPath, [script], { encoding: "utf8" });
    };
    for (const source of [
      'import * as THREE from "three";\n',
      "import { Mesh } from 'three/src/objects/Mesh.js';\n",
      'import { Canvas } from "@react-three/fiber";\n',
      'import "@react-three/drei";\n',
      'import Svg from "react-native-svg";\n',
      'export { Circle } from "react-native-svg";\n',
      'const svg = require("react-native-svg");\n',
      'const three = await import("three");\n',
      'const path = require.resolve("three");\n',
      "const path = require.resolve('react-native-svg/package.json');\n",
      "const three = await import(`three`);\n",
      "const path = require.resolve(`@react-three/fiber`);\n",
      "const loader = await import(`three/examples/jsm/loaders/GLTFLoader.js`);\n",
      "const loader = await import(`three/examples/jsm/loaders/${name}.js`);\n",
      "const fiber = await import(`@react-three/${name}`);\n",
      "const path = require.resolve(`react-native-svg/${file}`);\n",
      'const path = import.meta.resolve("three");\n',
      "const path = import.meta.resolve('react-native-svg');\n",
      "const path = import.meta.resolve(`three`);\n",
      'const path = import.meta.resolve("@react-three/fiber");\n',
    ]) {
      const result = await run(source);
      assert.equal(result.status, 1, source);
      assert.match(result.stderr, /Native renderer boundary check failed/);
    }
    const allowed = await run(
      [
        'import { View } from "react-native";',
        "// react-native-svg and three are not dependencies of this package.",
        'const note = "uses react-native-svg and @react-three/fiber";',
        'import "three-stdlib-lookalike";',
        "const lazy = await import(`./${name}.js`);",
        "const dynamic = await import(`${name}`);",
        "const lookalike = await import(`three-stdlib-lookalike`);",
        // A fixed start with no slash, then a variable end, could be any package that starts with those letters.
        "const either = await import(`three${suffix}`);",
        'const local = import.meta.resolve("./local.js");',
        'const near = import.meta.resolve("three-stdlib-lookalike");',
        "// Markdown code such as from `three` in a comment is not an import.",
        "",
      ].join("\n"),
    );
    assert.equal(allowed.status, 0, allowed.stderr);
  } finally {
    await rm(directory, { force: true, recursive: true });
  }
});
