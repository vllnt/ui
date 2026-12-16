export type Json =
  | boolean
  | null
  | number
  | readonly Json[]
  | string
  | { readonly [key: string]: Json };

export type PatchOp =
  | { from: string; op: "copy" | "move"; path: string }
  | { op: "add" | "replace" | "test"; path: string; value: Json }
  | { op: "remove"; path: string };

class PatchError extends Error {
  readonly index?: number;

  constructor(message: string, index?: number) {
    super(message);
    if (index !== undefined) this.index = index;
  }
}

function parsePointer(path: string): readonly string[] {
  if (path === "") return [];
  if (!path.startsWith("/") || /~(?![01])/.test(path)) {
    throw new PatchError(`Invalid JSON Pointer "${path}".`);
  }
  return path
    .slice(1)
    .split("/")
    .map((token) =>
      token.replaceAll(/~[01]/g, (escape) => (escape === "~1" ? "/" : "~")),
    );
}

function isArray(value: Json | undefined): value is readonly Json[] {
  return Array.isArray(value);
}

function isObject(
  value: Json | undefined,
): value is Readonly<Record<string, Json>> {
  return value !== null && typeof value === "object" && !isArray(value);
}

function arrayIndex(
  array: readonly Json[],
  token: string,
  isAdd = false,
): number {
  if (isAdd && token === "-") return array.length;
  const index = Number(token);
  const limit = isAdd ? array.length : array.length - 1;
  if (!/^(0|[1-9][0-9]*)$/.test(token) || index > limit) {
    throw new PatchError(`Invalid array index "${token}".`);
  }
  return index;
}

function hasOwn(object: object, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(object, key);
}

function ownValue(object: Readonly<Record<string, Json>>, key: string): Json {
  const value = hasOwn(object, key) ? object[key] : undefined;
  if (value === undefined)
    throw new PatchError(`Missing object member "${key}".`);
  return value;
}

function child(document: Json | undefined, token: string): Json {
  if (isArray(document)) {
    const value = document[arrayIndex(document, token)];
    if (value !== undefined) return value;
  }
  if (isObject(document)) return ownValue(document, token);
  throw new PatchError(`Cannot access "${token}" in a non-container.`);
}

function read(document: Json | undefined, path: readonly string[]): Json {
  const value = path.reduce(child, document);
  if (value === undefined) throw new PatchError("Missing root document.");
  return value;
}

type Edit = { op: "add" | "replace"; value: Json } | { op: "remove" };

function editChild(
  document: Json | undefined,
  token: string,
  edit: Edit,
): Json {
  if (isArray(document)) {
    const index = arrayIndex(document, token, edit.op === "add");
    const next = [...document];
    if (edit.op === "remove") next.splice(index, 1);
    else if (edit.op === "add") next.splice(index, 0, edit.value);
    else next[index] = edit.value;
    return next;
  }
  if (isObject(document)) {
    if (edit.op !== "add") ownValue(document, token);
    if (edit.op !== "remove") return { ...document, [token]: edit.value };
    const { [token]: omitted, ...next } = document;
    return next;
  }
  throw new PatchError(`Cannot edit "${token}" in a non-container.`);
}

function write(
  document: Json | undefined,
  path: readonly string[],
  edit: Edit,
): Json | undefined {
  function descend(parent: Json | undefined, depth: number): Json {
    const token = path[depth];
    if (token === undefined) throw new PatchError("Missing path token.");
    if (depth === path.length - 1) return editChild(parent, token, edit);
    return editChild(parent, token, {
      op: "replace",
      value: descend(child(parent, token), depth + 1),
    });
  }

  if (path.length > 0) return descend(document, 0);
  if (edit.op !== "add" && document === undefined) {
    throw new PatchError("Missing root document.");
  }
  return edit.op === "remove" ? undefined : edit.value;
}

function jsonEqual(left: Json | undefined, right: Json | undefined): boolean {
  if (left === right) return true;
  if (isArray(left) && isArray(right)) {
    return (
      left.length === right.length &&
      left.every((value, index) => jsonEqual(value, right[index]))
    );
  }
  if (isObject(left) && isObject(right)) {
    const entries = Object.entries(left);
    return (
      entries.length === Object.keys(right).length &&
      entries.every(
        ([key, value]) => hasOwn(right, key) && jsonEqual(value, right[key]),
      )
    );
  }
  return false;
}

function move(
  document: Json | undefined,
  from: readonly string[],
  path: readonly string[],
): Json | undefined {
  const value = read(document, from);
  if (from.every((token, index) => token === path[index])) {
    if (from.length === path.length) return document;
    throw new PatchError("Cannot move a value into its own descendant.");
  }
  return write(write(document, from, { op: "remove" }), path, {
    op: "add",
    value,
  });
}

function applyOperation(
  document: Json | undefined,
  operation: PatchOp,
): Json | undefined {
  const path = parsePointer(operation.path);
  switch (operation.op) {
    case "add":
    case "replace":
      return write(document, path, {
        op: operation.op,
        value: operation.value,
      });
    case "remove":
      return write(document, path, { op: "remove" });
    case "copy":
      return write(document, path, {
        op: "add",
        value: read(document, parsePointer(operation.from)),
      });
    case "move":
      return move(document, parsePointer(operation.from), path);
    case "test":
      if (!jsonEqual(read(document, path), operation.value)) {
        throw new PatchError(`Test failed at "${operation.path}".`);
      }
      return document;
  }
}

function applyAt(
  document: Json | undefined,
  operation: PatchOp,
  index: number,
): Json | undefined {
  try {
    return applyOperation(document, operation);
  } catch (error) {
    if (!(error instanceof PatchError)) throw error;
    throw new PatchError(error.message, index);
  }
}

/**
 * Copy edited ancestors while applying a patch. Publish the result after every operation succeeds.
 * A failure names the zero-based `index` of the operation that caused it, when one did.
 */
export function applyJsonPatch(
  document: Json,
  operations: readonly PatchOp[],
): { index?: number; message: string; ok: false } | { ok: true; value: Json } {
  try {
    const value = operations.reduce<Json | undefined>(applyAt, document);
    if (value === undefined) {
      return {
        message: "Patch must leave a JSON document at the root.",
        ok: false,
      };
    }
    return { ok: true, value };
  } catch (error) {
    if (!(error instanceof PatchError)) throw error;
    return {
      message: error.message,
      ok: false,
      ...(error.index === undefined ? {} : { index: error.index }),
    };
  }
}
