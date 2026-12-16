import { describe, expect, it, vi } from "vitest";

import { copyImage, shareImageFilename } from "./share-image";

const SRC = "/api/og?title=Button&type=component&slug=button";

/** A ClipboardItem stand-in that keeps its items. */
class FakeClipboardItem {
  readonly items: Record<string, Promise<Blob>>;

  constructor(items: Record<string, Promise<Blob>>) {
    this.items = items;
  }
}

function pngResponse(): Promise<Response> {
  return Promise.resolve(
    new Response(new Blob(["png"], { type: "image/png" }), { status: 200 }),
  );
}

describe("copyImage", () => {
  it("writes a pending PNG to the clipboard and resolves 'copied'", async () => {
    const written: FakeClipboardItem[] = [];
    const fetchImage = vi.fn(pngResponse);
    const write = vi.fn((items: FakeClipboardItem[]) => {
      written.push(...items);
      return Promise.resolve();
    });

    const result = await copyImage(SRC, {
      clipboard: { write },
      createItem: (items) => new FakeClipboardItem(items),
      fetch: fetchImage,
    });

    expect(result).toBe("copied");
    expect(fetchImage).toHaveBeenCalledWith(SRC);
    expect(write).toHaveBeenCalledOnce();
    const blob = await written[0]?.items["image/png"];
    expect(blob?.type).toBe("image/png");
  });

  it("hands write a Promise, not an awaited blob (Safari keeps the gesture)", async () => {
    let received: unknown;
    const write = vi.fn((items: FakeClipboardItem[]) => {
      received = items[0]?.items["image/png"];
      return Promise.resolve();
    });

    await copyImage(SRC, {
      clipboard: { write },
      createItem: (items) => new FakeClipboardItem(items),
      fetch: pngResponse,
    });

    expect(received).toBeInstanceOf(Promise);
  });

  it("resolves 'unsupported' when the browser has no image clipboard", async () => {
    const fetchImage = vi.fn(pngResponse);

    await expect(
      copyImage(SRC, { clipboard: undefined, fetch: fetchImage }),
    ).resolves.toBe("unsupported");
    await expect(
      copyImage(SRC, {
        clipboard: { write: vi.fn() },
        createItem: undefined,
        fetch: fetchImage,
      }),
    ).resolves.toBe("unsupported");
    expect(fetchImage).not.toHaveBeenCalled();
  });

  it("resolves 'failed' when the write rejects", async () => {
    const write = vi.fn(() =>
      Promise.reject(new DOMException("Denied", "NotAllowedError")),
    );

    await expect(
      copyImage(SRC, {
        clipboard: { write },
        createItem: (items) => new FakeClipboardItem(items),
        fetch: pngResponse,
      }),
    ).resolves.toBe("failed");
  });

  it("resolves 'failed' when the card does not load", async () => {
    const write = vi.fn(async (items: FakeClipboardItem[]) => {
      await items[0]?.items["image/png"];
    });

    await expect(
      copyImage(SRC, {
        clipboard: { write },
        createItem: (items) => new FakeClipboardItem(items),
        fetch: () => Promise.resolve(new Response("", { status: 500 })),
      }),
    ).resolves.toBe("failed");
  });
});

describe("shareImageFilename", () => {
  it("names the file after the component and the version", () => {
    expect(shareImageFilename("button", "0.4.0")).toBe(
      "button-vllnt-ui-v0.4.0.png",
    );
  });
});
