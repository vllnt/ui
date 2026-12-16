import { resolve } from "node:path";

import { build } from "esbuild";

import { bundleBadgeResolver } from "../../build.ts";
import { files } from "./generate.ts";

const vuePackage = resolve(import.meta.dirname, "../../../../../ui-vue");
const exported = [
  "Badge", "Button", "Comment", "Fragment", "Heading", "createApp", "createSSRApp", "h", "nextTick", "reactive", "ref", "renderToString",
] as const;

/** What the unit tests use of the bundle. Vue's own types do not resolve from this package, so they stay structural. */
export interface VueBundle {
  Badge: unknown;
  Button: unknown;
  Comment: unknown;
  Fragment: unknown;
  Heading: unknown;
  h(type: unknown, props?: Record<string, unknown> | null, children?: unknown): unknown;
  createApp(root: { render(): unknown }): { mount(container: Element): unknown };
  createSSRApp(root: { render(): unknown }): unknown;
  nextTick(): Promise<void>;
  reactive<T extends object>(value: T): T;
  ref<T>(value: T): { value: T };
  renderToString(app: unknown): Promise<string>;
}

function isBundle(value: unknown): value is VueBundle {
  return typeof value === "object" && value !== null && exported.every((name) => name in value);
}

/**
 * Bundle the generated Vue sources with Vue itself in memory and import the result,
 * so unit tests run exactly what the generator emits without a build or an install.
 * Each tag loads its own copy of Vue, so a test file can choose whether the DOM exists first.
 */
export async function loadVue(tag: string): Promise<VueBundle> {
  const modules = new Map<string, { contents: string; loader: "js" | "ts" }>();
  modules.set("./recipe-runtime.js", { contents: (await bundleBadgeResolver()).code, loader: "js" });
  for (const [name, contents] of await files()) {
    if (!name.endsWith(".d.ts")) modules.set(`./${name.replace(/\.ts$/, ".js")}`, { contents, loader: "ts" });
  }
  const { outputFiles } = await build({
    stdin: {
      contents: `export * from "./index.js";
export { Comment, Fragment, createApp, createSSRApp, h, nextTick, reactive, ref } from "vue";
export { renderToString } from "vue/server-renderer";`,
      loader: "ts",
      resolveDir: vuePackage,
    },
    bundle: true,
    format: "esm",
    logLevel: "silent",
    platform: "browser",
    write: false,
    define: {
      "process.env.NODE_ENV": '"development"',
      __VUE_OPTIONS_API__: "false",
      __VUE_PROD_DEVTOOLS__: "false",
      __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: "false",
    },
    plugins: [{
      name: "generated-vue",
      setup(builder) {
        builder.onResolve({ filter: /^\.\// }, ({ path }) => modules.has(path) ? { path, namespace: "generated" } : undefined);
        builder.onLoad({ filter: /.*/, namespace: "generated" }, ({ path }) => ({ ...modules.get(path), resolveDir: vuePackage }));
      },
    }],
  });
  const [output] = outputFiles;
  if (!output) throw new Error("The Vue bundle produced no output.");
  const loaded: unknown = await import(`data:text/javascript;base64,${Buffer.from(`${output.text}\n//${tag}`).toString("base64")}`);
  if (!isBundle(loaded)) throw new Error("The Vue bundle is missing an expected export.");
  return loaded;
}
