import assert from "node:assert/strict";
import { hash } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join } from "node:path";

const mime: Readonly<Record<string, string>> = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".woff2": "font/woff2",
};

/** Serve only the built consumer files, on an ephemeral loopback port. */
export async function serve(directory: string) {
  const files = new Set((await readdir(directory)).sort().filter((name) => mime[extname(name)]));
  const assetHashes = Object.fromEntries(await Promise.all([...files].map(async (name) =>
    [name, hash("sha256", await readFile(join(directory, name)))] as const,
  )));
  const server = createServer(async (req, res) => {
    const name = req.url === "/" ? "index.html" : req.url?.slice(1) ?? "";
    const type = mime[extname(name)];
    if (!type || !files.has(name)) {
      res.writeHead(404).end();
      return;
    }
    try {
      const body = await readFile(join(directory, name));
      res.writeHead(200, { "content-type": type }).end(body);
    } catch {
      res.writeHead(500).end();
    }
  });
  await new Promise<void>((done, fail) => {
    server.once("error", fail);
    server.listen(0, "127.0.0.1", done);
  });
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("Parity server needs a TCP port.");
  const url = `http://127.0.0.1:${address.port}/`;
  return {
    url,
    assetHashes,
    async verifyAssets() {
      for (const [name, sha256] of Object.entries(assetHashes)) {
        const response = await fetch(new URL(encodeURIComponent(name), url));
        assert.ok(response.ok, `[asset-hash] ${name} returned HTTP ${response.status}.`);
        assert.equal(hash("sha256", Buffer.from(await response.arrayBuffer())), sha256,
          `[asset-hash] ${name} changed during verification.`);
      }
    },
    close: () => new Promise<void>((done, fail) =>
      server.close((error) => error ? fail(error) : done()),
    ),
  };
}
