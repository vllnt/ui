const dependencyFields = [
  "dependencies",
  "devDependencies",
  "optionalDependencies",
  "peerDependencies",
] as const;

const npmAlias = /^npm:((?:@[\w.-]+\/)?[\w.-]+)@(.+)$/;
const workspacePrefix = "workspace:";

const versionPart = String.raw`(?:0|[1-9]\d*|[xX*])`;
const identifiers = String.raw`[\da-zA-Z-]+(?:\.[\da-zA-Z-]+)*`;
const version = String.raw`v?${versionPart}(?:\.${versionPart}){0,2}(?:-${identifiers})?(?:\+${identifiers})?`;
const comparator = String.raw`(?:(?:<=|>=|~>|[<>=~^])[ \t]*)?${version}`;
const rangeGroup = String.raw`(?:${version}[ \t]+-[ \t]+${version}|${comparator}(?:[ \t]+${comparator})*)`;
const semverRange = new RegExp(
  String.raw`^${rangeGroup}(?:[ \t]*\|\|[ \t]*${rangeGroup})*$`,
);
const distTag = /^(?!\.)[\w.!~*'()-]+$/;
// Package managers can treat a tarball filename as a path even if it looks like a version.
const tarball = /\.(?:tgz|tar(?:\.gz)?)$/i;

export function findRendererDependencyViolations(
  manifest: Partial<Record<(typeof dependencyFields)[number], unknown>>,
  isRenderer: (name: string) => boolean,
) {
  return dependencyFields.flatMap((field) => {
    const dependencies = manifest[field];
    if (!dependencies || typeof dependencies !== "object") return [];

    return Object.entries(dependencies as Record<string, unknown>).flatMap(
      ([name, specifier]) => {
        const entry = { field, name, specifier };
        if (typeof specifier !== "string") {
          return [{ ...entry, reason: "unresolvable specifier" }];
        }

        const value = specifier.trim();
        const [, target = name, range = value] = npmAlias.exec(value) ?? [];
        const workspace = value.startsWith(workspacePrefix);
        const selection = workspace
          ? value.slice(workspacePrefix.length)
          : range;
        const allowed =
          !tarball.test(selection) &&
          (semverRange.test(selection) ||
            (workspace
              ? selection === "^" || selection === "~"
              : distTag.test(selection)));

        if (!allowed) return [{ ...entry, reason: "unresolvable specifier" }];
        if (isRenderer(name) || isRenderer(target)) {
          return [{ ...entry, reason: "renderer dependency" }];
        }
        return [];
      },
    );
  });
}
