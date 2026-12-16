import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { installedBannedPackages } from "./check-clean-install.mjs";

const script = join(import.meta.dirname, "check-clean-install.mjs");

/** A throwaway repo whose pnpm store holds these folders and whose node_modules holds those. */
function withInstall({ store = [], top = [] }, run) {
  const root = mkdtempSync(join(tmpdir(), "clean-install-"));
  try {
    mkdirSync(join(root, "node_modules", ".pnpm"), { recursive: true });
    for (const entry of store) mkdirSync(join(root, "node_modules", ".pnpm", entry), { recursive: true });
    for (const entry of top) mkdirSync(join(root, "node_modules", entry), { recursive: true });
    return run(root);
  } finally {
    rmSync(root, { force: true, recursive: true });
  }
}

const cli = (root) => spawnSync(process.execPath, [script, root], { encoding: "utf8" });

test("a clean install passes", () => {
  withInstall(
    { store: ["react@19.3.1", "@vllnt+ui-core@0.1.0", "lucide-react@1.0.0"], top: ["react", "@vllnt"] },
    (root) => {
      assert.deepEqual(installedBannedPackages(root), []);
      const result = cli(root);
      assert.equal(result.status, 0, result.stderr);
      assert.match(result.stdout, /passed/);
    },
  );
});

test("a package whose name only starts with three or react-native-svg is not one of them", () => {
  withInstall(
    { store: ["three-stdlib@2.36.1_three@0.187.0", "three-mesh-bvh@0.8.3", "react-native-svg-transformer@1.5.0"] },
    (root) => assert.deepEqual(installedBannedPackages(root), []),
  );
});

test("each banned package fails the check, with a peer suffix or not", () => {
  const banned = [
    "three@0.187.0",
    "@types+three@0.187.0",
    "@react-three+fiber@9.8.2_react@19.3.1",
    "@react-three+drei@10.7.9_three@0.187.0",
    "react-native-svg@15.15.4_react-native@0.86.3",
  ];
  for (const entry of banned) {
    withInstall({ store: ["react@19.3.1", entry] }, (root) => {
      assert.deepEqual(installedBannedPackages(root), [join("node_modules", ".pnpm", entry)], entry);
      assert.equal(cli(root).status, 1, entry);
    });
  }
});

test("a banned package linked straight under node_modules fails the check", () => {
  for (const entry of ["three", "react-native-svg", "@react-three", "@types/three"]) {
    withInstall({ top: [entry] }, (root) => {
      assert.deepEqual(installedBannedPackages(root), [join("node_modules", entry)], entry);
    });
  }
});

test("the failure lists every banned package and says where to fix it", () => {
  withInstall({ store: ["three@0.187.0", "react-native-svg@15.15.4"] }, (root) => {
    const result = cli(root);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /three@0\.187\.0/);
    assert.match(result.stderr, /react-native-svg@15\.15\.4/);
    assert.match(result.stderr, /@vllnt\/ui-3d/);
  });
});

test("a repo with no install fails, so a misplaced step cannot pass by checking nothing", () => {
  const root = mkdtempSync(join(tmpdir(), "clean-install-"));
  try {
    assert.throws(() => installedBannedPackages(root), /run this after pnpm install/);
    assert.notEqual(cli(root).status, 0);
  } finally {
    rmSync(root, { force: true, recursive: true });
  }
});
