/**
 * Merges a `labels` prop over its defaults, one key at a time. A key the
 * caller sets to `undefined` (or `null`) keeps its default, where an object
 * spread would erase it and leave an empty accessible name.
 *
 * @param defaults - Every label, with its default value.
 * @param labels - Optional overrides from the caller.
 * @returns The defaults with each set override applied.
 *
 * @example
 * ```ts
 * resolveLabels({ stop: "Stop" }, { stop: undefined }); // { stop: "Stop" }
 * ```
 *
 * @public
 */
export function resolveLabels<TLabels extends object>(
  defaults: NoInfer<Readonly<Required<TLabels>>>,
  labels?: TLabels,
): Required<TLabels> {
  const overrides = Object.entries(labels ?? {}).filter(
    ([, value]) => value !== undefined && value !== null,
  );
  return { ...defaults, ...Object.fromEntries(overrides) };
}
