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
    sections: [
      {
        heading: "Marketing scale",
        text: [
          'Set `data-type-scale="marketing"` on the root element or on a wrapper to grow steps 1 to 4 with the viewport, from 390px to 1280px wide: step 1 goes from 32px to 48px, step 2 from 26px to 36px, step 3 from 22px to 30px and step 4 from 20px to 24px. Line height is 1.2 and the weight is 600. Steps 5 and 6 keep the app scale. Portals keep the app scale only when the attribute is on a wrapper; on the root they scale too. Every heading inside the wrapper scales, and there is no reset: put widgets that must stay dense outside the wrapper (prefer a wrapper over the root when the page mixes app widgets), or set the type variables inline. See the Display page for the example.',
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
