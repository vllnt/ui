/**
 * Lint rule: a module-level `cva`, `createContext`, `memo` or `lazy` call
 * carries a `/* @__PURE__ *\/` annotation.
 *
 * A bundler cannot tell that these calls have no side effects, so without the
 * annotation it keeps them, and everything they reference, in every bundle that
 * loads the module, even when nothing imports the result. With it, a consumer
 * who imports one part of a module (`Sheet` but not `sheetVariants`, `Button`
 * but not a context) drops the rest.
 *
 * The rule looks only at the top level of a module, where the call runs on
 * import. It also matches `React.createContext(...)`, `React.memo(...)` and
 * `React.lazy(...)`. The fix inserts the annotation.
 */

const PURE_ANNOTATION = /^\s*[#@]__PURE__\s*$/;

const CALLEES = new Set(["createContext", "cva", "lazy", "memo"]);

const calleeName = (callee) => {
  if (callee.type === "Identifier") {
    return callee.name;
  }
  if (
    callee.type === "MemberExpression" &&
    !callee.computed &&
    callee.object.type === "Identifier" &&
    callee.object.name === "React"
  ) {
    return callee.property.name;
  }
  return undefined;
};

export default {
  create(context) {
    const { sourceCode } = context;

    const check = (node) => {
      const call = node.init;
      if (call?.type !== "CallExpression") {
        return;
      }
      const name = calleeName(call.callee);
      if (!CALLEES.has(name)) {
        return;
      }
      const annotated = sourceCode
        .getCommentsBefore(call)
        .some((comment) => PURE_ANNOTATION.test(comment.value));
      if (annotated) {
        return;
      }
      context.report({
        data: { name: sourceCode.getText(call.callee) },
        fix: (fixer) => fixer.insertTextBefore(call, "/* @__PURE__ */ "),
        messageId: "annotation",
        node: call,
      });
    };

    return {
      "Program > ExportNamedDeclaration > VariableDeclaration > VariableDeclarator":
        check,
      "Program > VariableDeclaration > VariableDeclarator": check,
    };
  },
  meta: {
    docs: {
      description:
        "Require `/* @__PURE__ */` on module-level cva, createContext, memo and lazy calls.",
    },
    fixable: "code",
    messages: {
      annotation:
        "Put `/* @__PURE__ */` before this module-level `{{name}}(...)` call (`eslint --fix` does it), so a bundler can drop it when nothing imports its result.",
    },
    schema: [],
    type: "problem",
  },
};
