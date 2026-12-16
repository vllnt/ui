import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  closeSync, constants, cpSync, createReadStream, lstatSync, mkdirSync, openSync,
  readdirSync, readFileSync, readlinkSync, writeFileSync,
} from "node:fs";
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from "node:path";

type Git = (...args: string[]) => string;

export function gitIn(checkout: string): Git {
  return (...args) => execFileSync("git", args, { cwd: checkout, encoding: "utf8" }).trim();
}

export function verifyRevision(git: Git, expected?: string) {
  const actual = git("rev-parse", "HEAD");
  assert.equal(git("status", "--porcelain=v1", "--untracked-files=all"), "",
    "[checkout] Renderer verification requires a clean checkout.");
  if (expected !== undefined) {
    assert.equal(actual, expected, "[checkout] HEAD changed during renderer verification.");
  }
  return actual;
}

/** Export committed inputs only, including the verifier that will run from this directory. */
export async function archiveRevision(checkout: string, sha: string, directory: string) {
  const root = join(directory, "source");
  const tar = join(directory, "source.tar");
  mkdirSync(root);
  const fd = openSync(tar, "wx");
  try {
    execFileSync("git", ["archive", "--format=tar", sha], {
      cwd: checkout, stdio: ["ignore", fd, "inherit"],
    });
  } finally {
    closeSync(fd);
  }
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(tar)) hash.update(chunk);
  execFileSync("tar", ["-xf", tar, "-C", root]);
  return { root, snapshotSha256: hash.digest("hex") };
}

export function within(root: string, path: string) {
  const fromRoot = relative(root, path);
  return !isAbsolute(fromRoot) && fromRoot !== ".." && !fromRoot.startsWith(`..${sep}`);
}

/**
 * Copy the installed toolchain without following pnpm's relative workspace links.
 * A renderer with a peer also needs its own package's install, which holds that peer.
 */
export function stageDependencies(checkout: string, root: string, rendererModules: readonly string[] = []) {
  const lock = readFileSync(join(root, "pnpm-lock.yaml"));
  assert.ok(lock.equals(readFileSync(join(checkout, "node_modules/.pnpm/lock.yaml"))),
    "[snapshot] Installed dependencies do not match the archived lockfile.");
  const bins = new Set<string>();
  for (const modules of ["node_modules", "packages/ui/node_modules", "packages/ui-core/node_modules", ...rendererModules]) {
    cpSync(join(checkout, modules), join(root, modules), {
      recursive: true,
      verbatimSymlinks: true,
      mode: constants.COPYFILE_FICLONE,
      filter(source, destination) {
        const name = basename(source);
        if ([".cache", ".vite", ".vitest-cache", ".pnpm-task-run-state-v1"].includes(name)) return false;
        const stat = lstatSync(source);
        if (stat.isSymbolicLink()) {
          const target = readlinkSync(source);
          assert.ok(!isAbsolute(target) && within(root, resolve(dirname(destination), target)),
            `[snapshot] Dependency link escapes the snapshot: ${relative(checkout, source)}`);
        } else if (name === ".bin" && stat.isDirectory()) {
          bins.add(destination);
        }
        return true;
      },
    });
  }
  // pnpm launchers also embed absolute NODE_PATH entries in their file contents.
  for (const bin of bins) {
    for (const entry of readdirSync(bin, { withFileTypes: true })) {
      if (!entry.isFile()) continue;
      const path = join(bin, entry.name);
      const script = readFileSync(path, "utf8");
      if (script.includes(checkout)) writeFileSync(path, script.replaceAll(checkout, root));
    }
  }
}
