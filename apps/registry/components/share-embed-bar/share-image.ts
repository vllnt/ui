/**
 * Copy and download helpers for the component share card. They take the
 * browser APIs as arguments so the unit tests can pass stand-ins.
 */

/** How a copy attempt ended. */
export type CopyImageResult = "copied" | "failed" | "unsupported";

/** The browser APIs a copy needs; `TItem` is the clipboard item type. */
export type CopyImageEnvironment<TItem extends object> = {
  readonly clipboard?: {
    readonly write: (items: TItem[]) => Promise<void>;
  };
  /** Builds a clipboard item, e.g. `new ClipboardItem(items)`. */
  readonly createItem?: (items: Record<string, Promise<Blob>>) => TItem;
  readonly fetch: (input: string) => Promise<Response>;
};

/**
 * The page's clipboard, ClipboardItem and fetch; either API is missing on
 * browsers without an image clipboard.
 *
 * @returns the browser environment for {@link copyImage}
 */
export function browserEnvironment(): CopyImageEnvironment<ClipboardItem> {
  return {
    clipboard:
      typeof navigator === "undefined" || !("clipboard" in navigator)
        ? undefined
        : navigator.clipboard,
    createItem:
      typeof ClipboardItem === "undefined"
        ? undefined
        : (items) => new ClipboardItem(items),
    fetch: (input) => fetch(input),
  };
}

async function pngBlob(response: Promise<Response>): Promise<Blob> {
  const result = await response;
  if (!result.ok) {
    throw new Error(`The card answered ${String(result.status)}`);
  }
  return result.blob();
}

/**
 * Copies the PNG at `imageUrl` to the clipboard. The clipboard item gets the
 * fetch as a pending Promise and `write` runs in the same task as the click:
 * Safari drops the user gesture when the code awaits before it writes.
 *
 * @param imageUrl - same-origin URL of the PNG
 * @param environment - the clipboard, item factory and fetch to use, e.g.
 *   {@link browserEnvironment}
 * @returns `copied`, `unsupported` when the browser has no image clipboard,
 *   or `failed` when the write or the fetch rejects
 * @example
 * const result = await copyImage("/api/og?title=Button", browserEnvironment());
 */
export async function copyImage<TItem extends object>(
  imageUrl: string,
  environment: CopyImageEnvironment<TItem>,
): Promise<CopyImageResult> {
  const { clipboard, createItem } = environment;
  if (!clipboard?.write || !createItem) return "unsupported";
  try {
    await clipboard.write([
      createItem({ "image/png": pngBlob(environment.fetch(imageUrl)) }),
    ]);
    return "copied";
  } catch {
    return "failed";
  }
}

/**
 * The download name of a component card, e.g. `button-vllnt-ui-v0.4.0.png`.
 *
 * @param slug - the component slug
 * @param version - the library version on the card
 * @returns the file name
 * @example
 * shareImageFilename("button", "0.4.0"); // "button-vllnt-ui-v0.4.0.png"
 */
export function shareImageFilename(slug: string, version: string): string {
  return `${slug}-vllnt-ui-v${version}.png`;
}

/**
 * Saves the PNG at `imageUrl` under `filename` through a temporary link.
 *
 * @param imageUrl - same-origin URL of the PNG
 * @param filename - the download name
 */
export function downloadImage(imageUrl: string, filename: string): void {
  const link = document.createElement("a");
  link.href = imageUrl;
  link.download = filename;
  link.rel = "noopener";
  document.body.append(link);
  link.click();
  link.remove();
}
