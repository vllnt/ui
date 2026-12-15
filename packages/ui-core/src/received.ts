/** The most characters of a value or name an error message quotes. */
const MAX_LENGTH = 60;

/**
 * Cut text longer than 60 characters and end it with `…`, so a value or name
 * of any length cannot flood an error message.
 */
export function shortened(text: string): string {
  return text.length > MAX_LENGTH ? `${text.slice(0, MAX_LENGTH)}…` : text;
}

/**
 * Say what arrived, for an error message. A string comes back quoted and cut
 * at 60 characters, a missing value as `missing`, and a list, object or
 * function by name, without dumping it.
 */
export function received(value: unknown): string {
  if (value === undefined) return "missing";
  if (typeof value === "string") return JSON.stringify(shortened(value));
  if (Array.isArray(value)) {
    return `a list of ${String(value.length)} ${value.length === 1 ? "item" : "items"}`;
  }
  if (typeof value === "function") return "a function";
  if (typeof value === "object" && value !== null) return "an object";
  return String(value);
}
