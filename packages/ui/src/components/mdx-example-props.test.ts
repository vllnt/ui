import { join } from "node:path";

import { describe, expect, it } from "vitest";

import {
  createMdxPropsChecker,
  formatFinding,
} from "../../scripts/check-mdx-props";

const FIXTURE = join(__dirname, "../../scripts/check-mdx-props-fixture");
const TSCONFIG = join(FIXTURE, "tsconfig.json");
const checker = createMdxPropsChecker({
  native: { entry: join(FIXTURE, "native/index.tsx"), tsconfig: TSCONFIG },
  web: { entry: join(FIXTURE, "web/index.tsx"), tsconfig: TSCONFIG },
});

/** An mdx page with one tsx fence that holds `code`, which starts on line 4. */
function page(code: string): string {
  return ["# Example", "", "```tsx", code, "```", ""].join("\n");
}

describe("check-mdx-props", () => {
  it("passes an example that uses only real props", () => {
    const text = page(
      '<Button type="submit" key="a" data-slot="x" onClick={save}>Save</Button>\n<Badge tone="danger" />',
    );
    expect(checker.check({ path: "valid.mdx", text })).toEqual([]);
  });

  it("names the file, line, component and prop of a planted fake prop", () => {
    const text = page('<Badge\n  tone="danger"\n  fakeProp="x"\n/>');
    const findings = checker.check({ path: "docs/badge.mdx", text });
    expect(findings).toEqual([
      { component: "Badge", file: "docs/badge.mdx", line: 6, prop: "fakeProp" },
    ]);
    expect(findings.map(formatFinding)).toEqual([
      'docs/badge.mdx:6: <Badge> has no prop "fakeProp"',
    ]);
  });

  it("checks a tag imported from @vllnt/ui-native against the native package", () => {
    const native = page(
      'import { Button } from "@vllnt/ui-native"\n\n<Button title="Save" onPress={save} />',
    );
    expect(checker.check({ path: "native.mdx", text: native })).toEqual([]);

    const web = page(
      'import { Button } from "@vllnt/ui"\n\n<Button onPress={save} />',
    );
    expect(
      checker.check({ path: "web.mdx", text: web }).map(formatFinding),
    ).toEqual(['web.mdx:6: <Button> has no prop "onPress"']);
  });

  it("skips tags imported from other modules and tags that are not library exports", () => {
    const text = page(
      'import { Badge } from "./local"\n\n<Badge anything />\n<Unknown whatever />',
    );
    expect(checker.check({ path: "other.mdx", text })).toEqual([]);
  });
});
