import assert from "node:assert/strict";

import { definition } from "../../../src/components/atoms/badge/badge.definition.ts";
import type { DefinitionStory } from "../../../src/lib/component-definition.ts";
import manifest from "../../../test/fixtures/renderers/react/cases.json" with { type: "json" };
import type { BadgeArgs, Fixture } from "./contract.ts";

const { border, size, tone, variant } = definition.contract.props;
const stories: readonly DefinitionStory<BadgeArgs>[] = definition.stories;
const authoredIds = ["status-fallback", "surface-override", "inline-leading"];
const longLabel = "Awaiting confirmation from the release manager before the scheduled maintenance window closes";

function fixture(id: string, args: BadgeArgs): Fixture {
  return { id, input: { ...args, children: args.children ?? definition.args.children } };
}

const storyCases = stories.flatMap((story) => {
  const id = ["story", story.name].join("/");
  const args = { ...definition.args, ...story.args };
  return story.row?.map((row, index) => ({
    ...fixture([id, index + 1].join("/"), { ...args, ...row.args }),
    group: { id, layout: story.rowLayout },
    sentence: row.sentence,
  })) ?? [fixture(id, args)];
});

const authoredCases = definition.cases.map((entry, index) => ({
  ...fixture(["authored", authoredIds[index]].join("/"), entry.args),
  expect: entry.expect,
}));

const contractCases = [
  ...border.values.map((value) =>
    fixture(["contract", "border", value].join("/"), { border: value })),
  ...size.values.map((value) =>
    fixture(["contract", "size", value].join("/"), { size: value })),
  ...tone.values.map((value) =>
    fixture(["contract", "tone", value].join("/"), { tone: value })),
  ...variant.values.map((value) =>
    fixture(["contract", "variant", value].join("/"), { variant: value })),
  ...[false, true].map((dot) =>
    fixture(["contract", "dot", dot].join("/"), { dot })),
];

const combinations = [undefined, ...tone.values].flatMap((tone) =>
  [undefined, ...variant.values].flatMap((variant) =>
    [false, true].map((dot) => fixture(
      ["matrix", tone ?? "omitted", variant ?? "omitted", dot ? "dot" : "no-dot"].join("/"),
      { children: tone ?? "Badge", dot, tone, variant },
    )),
  ),
);

const edgeCases: Fixture[] = [
  fixture("edge/omitted", {}),
  fixture("edge/conflicting-classes", {
    className: "bg-secondary text-secondary-foreground px-4 border-foreground",
    tone: "danger-tint",
    variant: "destructive",
  }),
  fixture("edge/outline-border-strong", { border: "strong", variant: "outline" }),
  fixture("edge/outline-border-none", { border: "none", variant: "outline" }),
  fixture("edge/escaped-text", { children: '<em>Ready</em> & "queued" > pending' }),
  fixture("edge/long-label", { children: longLabel, dot: true, tone: "info" }),
  {
    ...fixture("edge/attributes-and-update", {
      attrs: {
        id: "release-badge",
        title: "Release is queued",
        lang: "en",
        "aria-describedby": "release-before",
        "data-release": "queued",
      },
      children: "Queued",
      dot: true,
      tone: "info",
    }),
    referenceText: "Waiting for verification",
    update: {
      input: {
        attrs: {
          id: "release-badge-updated",
          lang: "fr",
          "aria-describedby": "release-after",
          "data-release": "ready",
        },
        children: "Ready",
        dot: false,
        tone: "danger-solid",
        size: "sm",
      },
      referenceText: "Verified and ready",
    },
  },
];

export const cases = [...storyCases, ...authoredCases, ...contractCases, ...combinations, ...edgeCases];

export function checkCaseManifest() {
  const counts = {
    stories: stories.length,
    storyCases: storyCases.length,
    authoredCases: authoredCases.length,
    contractCases: contractCases.length,
    combinations: combinations.length,
    edgeCases: edgeCases.length,
    total: cases.length,
  };
  const ids = cases.map(({ id }) => id);
  assert.equal(new Set(ids).size, cases.length, "Fixture ids must be unique.");
  assert.deepEqual({ counts, ids }, manifest, "Badge case manifest drift.");
}
