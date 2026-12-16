import * as React from "react";

import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";

import {
  AIArtifact,
  AIArtifactContent,
  AIArtifactCopyButton,
  AIArtifactDownloadButton,
  AIArtifactEditButton,
  AIArtifactFullscreenButton,
  AIArtifactToolbar,
  AIArtifactVersion,
  AIArtifactVersions,
} from "./ai-artifact";

const SAMPLE = `export function UserProfile({ name }: { name: string }) {
  return <div className="profile">Hello, {name}</div>;
}`;

const noop = (): void => {
  return;
};

const meta = {
  args: {
    language: "tsx",
    onEdit: noop,
    subtitle: "Generated component",
    title: "UserProfile.tsx",
    type: "code",
    value: SAMPLE,
  },
  argTypes: {
    type: {
      control: "select",
      options: [
        "code",
        "document",
        "diagram",
        "table",
        "html",
        "image",
        "custom",
      ],
    },
  },
  component: AIArtifact,
  title: "AI/AIArtifact",
} satisfies Meta<typeof AIArtifact>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: (args) => (
    <AIArtifact {...args}>
      <AIArtifactToolbar>
        <AIArtifactCopyButton />
        <AIArtifactEditButton />
        <AIArtifactDownloadButton />
        <AIArtifactFullscreenButton />
      </AIArtifactToolbar>
      <AIArtifactContent>
        <pre className="font-mono text-xs leading-relaxed">{SAMPLE}</pre>
      </AIArtifactContent>
      <AIArtifactVersions>
        <AIArtifactVersion label="v1" />
        <AIArtifactVersion active label="v2" />
      </AIArtifactVersions>
    </AIArtifact>
  ),
};

export const ReadOnly: Story = {
  args: {
    onEdit: undefined,
  },
  render: (args) => (
    <AIArtifact {...args}>
      <AIArtifactToolbar>
        <AIArtifactCopyButton />
        <AIArtifactEditButton />
        <AIArtifactDownloadButton />
      </AIArtifactToolbar>
      <AIArtifactContent>
        <pre className="font-mono text-xs leading-relaxed">{SAMPLE}</pre>
      </AIArtifactContent>
    </AIArtifact>
  ),
};

export const Document: Story = {
  args: {
    language: "md",
    subtitle: "Generated brief",
    title: "Project brief",
    type: "document",
    value: "# Project brief\n\nThis is a generated outline.",
  },
  render: (args) => (
    <AIArtifact {...args}>
      <AIArtifactToolbar>
        <AIArtifactCopyButton />
        <AIArtifactDownloadButton />
        <AIArtifactFullscreenButton />
      </AIArtifactToolbar>
      <AIArtifactContent>
        <article className="prose prose-sm dark:prose-invert">
          <h1>Project brief</h1>
          <p>This is a generated outline that the user can refine.</p>
          <ul>
            <li>Goal: articulate the problem</li>
            <li>Scope: single-quarter</li>
          </ul>
        </article>
      </AIArtifactContent>
    </AIArtifact>
  ),
};

export const Minimal: Story = {
  args: {
    language: undefined,
    onEdit: undefined,
    subtitle: undefined,
    title: "Notes",
    type: "document",
    value: "",
  },
};

const VERSIONS = [
  {
    label: "v1",
    value: `export function UserProfile({ name }: { name: string }) {
  return <div>{name}</div>;
}`,
  },
  { label: "v2", value: SAMPLE },
  {
    label: "v3",
    value: `export function UserProfile({ name }: { name: string }) {
  return <h2 className="profile">Welcome back, {name}</h2>;
}`,
  },
];

function VersionedArtifact() {
  const [value, setValue] = React.useState(SAMPLE);
  return (
    <AIArtifact
      className="w-[28rem]"
      language="tsx"
      subtitle="Generated component"
      title="UserProfile.tsx"
      value={value}
    >
      <AIArtifactToolbar>
        <AIArtifactFullscreenButton />
      </AIArtifactToolbar>
      <AIArtifactContent>
        <pre className="font-mono text-xs leading-relaxed">{value}</pre>
      </AIArtifactContent>
      <AIArtifactVersions>
        {VERSIONS.map((item) => (
          <AIArtifactVersion
            active={item.value === value}
            key={item.label}
            label={item.label}
            onClick={() => {
              setValue(item.value);
            }}
          />
        ))}
      </AIArtifactVersions>
    </AIArtifact>
  );
}

/**
 * Steps back to v1, forward to v3, then expands the artifact. It ends on v3
 * with the fullscreen toggle pressed.
 */
export const Demo: Story = {
  parameters: { demo: { durationMs: 6000 } },
  play: demoPlay(async (demo, { canvas }) => {
    const versions = within(
      canvas.getByRole("navigation", { name: "Versions" }),
    );
    const content = canvas.getByRole("region", { name: "Artifact content" });
    await demo.click(versions.getByRole("button", { name: "v1" }));
    await expect(versions.getByRole("button", { name: "v1" })).toHaveAttribute(
      "aria-current",
      "true",
    );
    await expect(content).toHaveTextContent("return <div>{name}</div>;");
    await demo.click(versions.getByRole("button", { name: "v3" }));
    await expect(content).toHaveTextContent("Welcome back, {name}");
    await expect(
      versions.getByRole("button", { name: "v1" }),
    ).not.toHaveAttribute("aria-current");
    await demo.click(canvas.getByRole("button", { name: "Enter fullscreen" }));
    await expect(
      canvas.getByRole("button", { name: "Exit fullscreen" }),
    ).toHaveAttribute("aria-pressed", "true");
  }),
  render: () => <VersionedArtifact />,
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
