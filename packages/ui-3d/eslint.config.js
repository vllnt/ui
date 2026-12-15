import { react } from "@vllnt/eslint-config";

export default [
  {
    ignores: [
      "dist/**",
      "node_modules/**",
      "scripts/**",
      "eslint.config.js",
      "tsup.config.ts",
      "vitest.config.ts",
    ],
  },
  ...react,
  {
    // React Three Fiber sets these on three.js objects, which the DOM rule does not know.
    rules: {
      "react/no-unknown-property": [
        "error",
        { ignore: ["material", "position", "renderOrder", "rotation"] },
      ],
    },
  },
  {
    linterOptions: {
      reportUnusedDisableDirectives: "error",
    },
  },
];
