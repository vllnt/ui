/**
 * Say what arrived, for an error message. A string comes back quoted, a missing
 * value as `missing`, and a list, object or function by name, without dumping it.
 */
export function received(value: unknown): string {
  if (value === undefined) return "missing";
  if (typeof value === "string") return JSON.stringify(value);
  if (Array.isArray(value)) {
    return `a list of ${String(value.length)} ${value.length === 1 ? "item" : "items"}`;
  }
  if (typeof value === "function") return "a function";
  if (typeof value === "object" && value !== null) return "an object";
  return String(value);
}
