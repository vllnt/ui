import postcss from "postcss";

const importTarget = /^(?:(["'])(.*?)\1|url\(\s*(?:(["'])(.*?)\3|([^\s)]+))\s*\))/i;

/** Read CSS import targets, including conditional imports and url() syntax. */
export function stylesheetImports(css, file) {
  const imports = [];
  postcss.parse(css, { from: file }).walkAtRules(/^import$/i, ({ params }) => {
    const match = importTarget.exec(params);
    imports.push(match?.[2] ?? match?.[4] ?? match?.[5] ?? params);
  });
  return imports;
}
