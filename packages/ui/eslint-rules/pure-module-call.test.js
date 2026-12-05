import { react } from "@vllnt/eslint-config";
import { RuleTester } from "eslint";

import rule from "./pure-module-call.js";

const tsParser = react.find((entry) => entry.languageOptions?.parser)
  ?.languageOptions.parser;

const ruleTester = new RuleTester({
  languageOptions: {
    parser: tsParser,
    parserOptions: { ecmaFeatures: { jsx: true } },
  },
});

ruleTester.run("pure-module-call", rule, {
  invalid: [
    {
      code: `const dotVariants = cva("rounded-full", {});`,
      errors: [{ messageId: "annotation" }],
      output: `const dotVariants = /* @__PURE__ */ cva("rounded-full", {});`,
    },
    {
      code: `export const Ctx = createContext<Value | null>(null);`,
      errors: [{ messageId: "annotation" }],
      output: `export const Ctx = /* @__PURE__ */ createContext<Value | null>(null);`,
    },
    {
      code: `const Ctx = React.createContext(null);`,
      errors: [{ messageId: "annotation" }],
      output: `const Ctx = /* @__PURE__ */ React.createContext(null);`,
    },
    {
      code: `export const Flow = memo(function Flow() { return null; });`,
      errors: [{ messageId: "annotation" }],
      output: `export const Flow = /* @__PURE__ */ memo(function Flow() { return null; });`,
    },
    {
      code: `const Markdown = lazy(() => import("react-markdown"));`,
      errors: [{ messageId: "annotation" }],
      output: `const Markdown = /* @__PURE__ */ lazy(() => import("react-markdown"));`,
    },
    {
      code: `const a = 1, Ctx = /* other */ createContext(null);`,
      errors: [{ messageId: "annotation" }],
      output: `const a = 1, Ctx = /* other */ /* @__PURE__ */ createContext(null);`,
    },
  ],
  valid: [
    `const dotVariants = /* @__PURE__ */ cva("rounded-full", {});`,
    `const Ctx = /*#__PURE__*/ createContext(null);`,
    `export const Ctx = /* @__PURE__ */ React.createContext(null);`,
    // Inside a function the call runs with the function, so nothing to drop.
    `function make() { const Ctx = createContext(null); return Ctx; }`,
    // Other callees are out of scope.
    `const value = compute();`,
    `const Ctx = Other.createContext(null);`,
  ],
});
