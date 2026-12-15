import { resolve } from "node:path";

import { build } from "esbuild";

import { bundleBadgeResolver } from "../../build.ts";
import { files } from "./generate.ts";

const solidPackage = resolve(import.meta.dirname, "../../../../../ui-solid");
const exported = ["Badge", "Button", "Dynamic", "Heading", "createComponent", "createSignal", "render", "renderToString"] as const;

/** What the unit tests use of the bundle. Solid's own types do not resolve from this package, so they stay structural. */
export interface SolidBundle {
  Badge: unknown;
  Button: unknown;
  Dynamic: unknown;
  Heading: unknown;
  createComponent(component: unknown, props: Record<string, unknown>): unknown;
  createSignal<T>(value: T): [() => T, (next: T) => T];
  render(code: () => unknown, container: Element): () => void;
  renderToString(code: () => unknown): string;
}

function isBundle(value: unknown): value is SolidBundle {
  return typeof value === "object" && value !== null && exported.every((name) => name in value);
}

/**
 * Bundle the generated Solid sources with Solid itself in memory and import the result,
 * so unit tests run exactly what the generator emits without a build or an install.
 * The `server` target resolves Solid the way Node does, so `renderToString` works and `render` does not.
 * The `client` target resolves the browser build, so `render` works on a DOM and `renderToString` does not.
 * Each tag loads its own copy of Solid.
 */
export async function loadSolid(tag: string, target: "client" | "server"): Promise<SolidBundle> {
  const modules = new Map<string, { contents: string; loader: "js" | "ts" }>();
  modules.set("./recipe-runtime.js", { contents: (await bundleBadgeResolver()).code, loader: "js" });
  for (const [name, contents] of await files()) {
    if (!name.endsWith(".d.ts")) modules.set(`./${name.replace(/\.ts$/, ".js")}`, { contents, loader: "ts" });
  }
  const { outputFiles } = await build({
    stdin: {
      contents: `export * from "./index.js";
export { createComponent, createSignal } from "solid-js";
export { Dynamic, render, renderToString } from "solid-js/web";`,
      loader: "ts",
      resolveDir: solidPackage,
    },
    bundle: true,
    format: "esm",
    logLevel: "silent",
    platform: target === "client" ? "browser" : "node",
    conditions: target === "client" ? ["browser"] : ["node"],
    write: false,
    plugins: [{
      name: "generated-solid",
      setup(builder) {
        builder.onResolve({ filter: /^\.\// }, ({ path }) => modules.has(path) ? { path, namespace: "generated" } : undefined);
        builder.onLoad({ filter: /.*/, namespace: "generated" }, ({ path }) => ({ ...modules.get(path), resolveDir: solidPackage }));
      },
    }],
  });
  const [output] = outputFiles;
  if (!output) throw new Error("The Solid bundle produced no output.");
  const loaded: unknown = await import(`data:text/javascript;base64,${Buffer.from(`${output.text}\n//${tag}`).toString("base64")}`);
  if (!isBundle(loaded)) throw new Error("The Solid bundle is missing an expected export.");
  return loaded;
}
