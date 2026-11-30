import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const COMPONENTS = fileURLToPath(new URL("../packages/ui/src/components", import.meta.url));

test("component docs never name Radix: 0.4.0 has none, so a page says ui-sdk or native element props", () => {
  const found = readdirSync(COMPONENTS, { recursive: true })
    .filter((entry) => entry.endsWith(".mdx"))
    .flatMap((entry) =>
      readFileSync(join(COMPONENTS, entry), "utf8")
        .split("\n")
        .flatMap((line, index) => (/radix/i.test(line) ? [`${entry}:${index + 1}`] : [])),
    );
  assert.deepEqual(found, []);
});
