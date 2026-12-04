/**
 * Fixture for scripts/check-client-js.mjs. The script sets CLIENT_JS_BUNDLER
 * to "webpack" or "turbopack" and CLIENT_JS_ROOT to the repository root.
 * Webpack needs `optimizePackageImports` to prune the root barrel (see the
 * README, "Bundle size"); Turbopack prunes it by default.
 */
export default {
  ...(process.env.CLIENT_JS_BUNDLER === "webpack"
    ? { experimental: { optimizePackageImports: ["@vllnt/ui"] } }
    : { turbopack: { root: process.env.CLIENT_JS_ROOT } }),
};
