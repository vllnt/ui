import { readFile, readdir } from "node:fs/promises";
import { resolve } from "node:path";

import { build } from "esbuild";

import { bundleBadgeResolver } from "../../build.ts";
import { loadSvelteCompiler } from "../../isolation.ts";
import { files } from "./generate.ts";

const packages = resolve(import.meta.dirname, "../../../../..");
const sveltePackage = resolve(packages, "ui-svelte");
const fixtures = resolve(import.meta.dirname, "../../../../test/fixtures/renderers/svelte");

/** What the unit tests use of a bundle. Svelte's own types do not resolve from this package, so they stay structural. */
interface Bundle {
  Behavior: unknown;
  Host: unknown;
  /** Compiler warnings of the generated sources and the fixtures. */
  warnings: string[];
}

/** The bundle for a DOM: `mount` puts a component in a container and returns what the component exports. */
export interface ClientBundle extends Bundle {
  mount<Exports extends object>(component: unknown, options: { target: Element; props: Record<string, unknown> }): Exports;
  unmount(instance: unknown): Promise<void>;
  flushSync(): void;
}

/** The bundle for the server: `render` returns the markup of a component. */
export interface ServerBundle extends Bundle {
  render(component: unknown, options: { props: Record<string, unknown> }): { body: string };
}

function hasExports<T extends Bundle>(value: unknown, names: string[]): value is Omit<T, "warnings"> {
  return typeof value === "object" && value !== null && names.every((name) => name in value);
}

/**
 * Compile the generated Svelte sources and the fixtures in memory, bundle them with Svelte itself, and import the result,
 * so unit tests run exactly what the generator emits without a build or an install.
 * Each tag loads its own copy of Svelte, so a test file can choose whether the DOM exists first.
 */
async function load(tag: string, generate: "client" | "server") {
  const compiler = loadSvelteCompiler(packages);
  const warnings: string[] = [];
  const modules = new Map<string, { contents: string; loader: "js" | "ts" | "svelte" }>();
  modules.set("./recipe-runtime.js", { contents: (await bundleBadgeResolver()).code, loader: "js" });
  for (const [name, contents] of await files()) {
    if (name.endsWith(".svelte")) modules.set(`./${name}`, { contents, loader: "svelte" });
    else if (name.endsWith(".js")) modules.set(`./${name}`, { contents, loader: "js" });
    else if (!name.endsWith(".d.ts")) modules.set(`./${name.replace(/\.ts$/, ".js")}`, { contents, loader: "ts" });
  }
  for (const name of (await readdir(fixtures)).filter((file) => file.endsWith(".svelte"))) {
    modules.set(`./${name}`, { contents: await readFile(resolve(fixtures, name), "utf8"), loader: "svelte" });
  }
  const client = generate === "client";
  const { outputFiles } = await build({
    stdin: {
      contents: `export * from "./index.js";
export { default as Behavior } from "./Behavior.svelte";
export { default as Host } from "./Host.svelte";
${client ? 'export { flushSync, mount, unmount } from "svelte";' : 'export { render } from "svelte/server";'}`,
      loader: "ts",
      resolveDir: sveltePackage,
    },
    bundle: true,
    conditions: ["development"],
    format: "esm",
    logLevel: "silent",
    platform: client ? "browser" : "node",
    write: false,
    plugins: [{
      name: "generated-svelte",
      setup(builder) {
        builder.onResolve({ filter: /^\.\// }, ({ importer, namespace, path }) =>
          (importer === "<stdin>" || namespace === "generated") && modules.has(path) ? { path, namespace: "generated" } : undefined);
        builder.onResolve({ filter: /^@vllnt\/ui-svelte$/ }, () => ({ path: "./index.js", namespace: "generated" }));
        builder.onLoad({ filter: /.*/, namespace: "generated" }, ({ path }) => {
          const module = modules.get(path);
          if (!module) throw new Error(`Unknown generated module ${path}`);
          if (module.loader !== "svelte") return { contents: module.contents, loader: module.loader, resolveDir: sveltePackage };
          const { js, warnings: raised } = compiler.compile(module.contents, { filename: path, generate, dev: true });
          warnings.push(...raised.map(({ code, message }) => `${path} ${code}: ${message}`));
          return { contents: js.code, loader: "js", resolveDir: sveltePackage };
        });
      },
    }],
  });
  const [output] = outputFiles;
  if (!output) throw new Error("The Svelte bundle produced no output.");
  const loaded: unknown = await import(`data:text/javascript;base64,${Buffer.from(`${output.text}\n//${tag}`).toString("base64")}`);
  return { loaded, warnings };
}

/** Load the generated components for a DOM. */
export async function loadClient(tag: string): Promise<ClientBundle> {
  const { loaded, warnings } = await load(tag, "client");
  if (!hasExports<ClientBundle>(loaded, ["Behavior", "Host", "mount", "unmount", "flushSync"])) throw new Error("The Svelte client bundle is missing an expected export.");
  return { ...loaded, warnings };
}

/** Load the generated components for the server, where no DOM exists. */
export async function loadServer(tag: string): Promise<ServerBundle> {
  const { loaded, warnings } = await load(tag, "server");
  if (!hasExports<ServerBundle>(loaded, ["Behavior", "Host", "render"])) throw new Error("The Svelte server bundle is missing an expected export.");
  return { ...loaded, warnings };
}
