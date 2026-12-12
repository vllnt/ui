import { componentContracts } from "@vllnt/ui-core";

import type { ComponentDefinition } from "../../../lib/component-definition";

const contract = componentContracts.components.heading;

export const definition = {
  args: { children: "The quick brown fox", level: 1 },
  cases: [
    {
      args: {},
      expect: { classes: ["text-[length:var(--font-size-h2)]"] },
      name: "defaults to the level 2 scale",
    },
    {
      args: { level: 2, size: 1 },
      expect: {
        classes: ["text-[length:var(--font-size-h1)]"],
        withoutClasses: ["text-[length:var(--font-size-h2)]"],
      },
      name: "uses the requested scale in place of the level's scale",
    },
  ],
  contract,
  docs: {
    props: [
      {
        prop: "level",
        stories: ["Levels"],
        text: [
          "Choose the level that fits the document outline. Each level uses its corresponding typography tokens by default.",
        ],
      },
      {
        prop: "size",
        stories: ["DecoupledSize"],
        text: [
          "Set `size` to change the visual scale while keeping the same heading rank.",
        ],
      },
    ],
    usage: [
      {
        code: "<Heading level={1}>The quick brown fox</Heading>",
        story: "Default",
      },
    ],
  },
  stories: [
    { name: "Default" },
    {
      name: "Levels",
      row: contract.props.level.values.map((level) => ({
        args: { children: `Heading level ${level}`, level },
      })),
      rowLayout: "stack",
    },
    {
      args: { children: "An h2 rendered at h1 size", level: 2, size: 1 },
      name: "DecoupledSize",
    },
  ],
  title: "Core/Heading",
  webRender: {
    content: "children",
    root: { headingLevel: "level" },
  },
} as const satisfies ComponentDefinition<typeof contract>;
