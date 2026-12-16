export function availableId(
  preferredId: string,
  used: Pick<ReadonlySet<string>, "has">,
): string {
  let id = preferredId;
  // eslint-disable-next-line functional/no-loop-statements -- Probe without growing the call stack.
  for (let suffix = 2; used.has(id); suffix += 1) {
    id = `${preferredId}:${String(suffix)}`;
  }
  return id;
}

export function sourceKey({
  filename,
  mediaType,
  title,
  url,
}: {
  filename?: string;
  mediaType?: string;
  title?: string;
  url?: string;
}) {
  return JSON.stringify([url, title, filename, mediaType]);
}

export class SourceBindings {
  readonly #contents = new Map<string, Set<string>>();

  observe(wireId: string, key: string) {
    const contents = this.#contents.get(wireId);
    if (!contents) return "new";
    if (contents.has(key)) return "duplicate";
    contents.add(key);
    return "conflict";
  }

  bind(wireId: string, key: string) {
    this.#contents.set(wireId, new Set([key]));
  }
}
