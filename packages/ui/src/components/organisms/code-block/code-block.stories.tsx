import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";

import { withWrapper } from "../../../../.storybook/decorators";
import { demoPlay } from "../../../../.storybook/demo";

import { CodeBlock } from "./code-block";

const meta = {
  args: {
    children: `function greet(name: string): string {
  return \`Hello, \${name}!\`;
}

console.log(greet("World"));`,
    language: "typescript",
    showLanguage: true,
  },
  component: CodeBlock,
  title: "Content/CodeBlock",
} satisfies Meta<typeof CodeBlock>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Titled: Story = {
  args: {
    title: "greet.ts",
  },
};

export const LineNumbers: Story = {
  args: {
    showLineNumbers: true,
  },
};

export const Wrapped: Story = {
  args: {
    children: `const message = "A long line that does not fit in a narrow column, so it wraps onto the next row instead of scrolling sideways.";`,
    title: "message.ts",
    wrap: true,
  },
  decorators: [withWrapper("max-w-xs")],
};

export const Scrolling: Story = {
  args: {
    children: `const message = "A long line that does not fit in a narrow column, so it scrolls sideways because wrap is off.";`,
    title: "message.ts",
  },
  decorators: [withWrapper("max-w-xs")],
};

export const Full: Story = {
  args: {
    showLineNumbers: true,
    title: "greet.ts",
    wrap: true,
  },
};

export const Dark: Story = {
  args: {
    showLineNumbers: true,
    title: "greet.ts",
  },
  decorators: [withWrapper("dark bg-background p-4")],
};

const DEMO_CODE = `function greet(name: string): string {
  return \`Hello, \${name}!\`;
}

console.log(greet("World"));`;

/** Copies the snippet from the header button and shows the live confirmation. */
export const Demo: Story = {
  args: {
    children: DEMO_CODE,
    language: "typescript",
    showLineNumbers: true,
    title: "greet.ts",
    wrap: true,
  },
  parameters: { demo: { durationMs: 3700 } },
  play: demoPlay(async (demo, { canvas }) => {
    const button = canvas.getByRole("button", { name: "Copy code" });
    const writeText = fn().mockResolvedValue(undefined);
    // Only the scripted click needs to work without clipboard permission.
    const stubClipboard = (event: MouseEvent): void => {
      if (event.isTrusted) return;
      const original = Object.getOwnPropertyDescriptor(navigator, "clipboard");
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: { writeText },
      });
      queueMicrotask(() => {
        if (original) Object.defineProperty(navigator, "clipboard", original);
        else Reflect.deleteProperty(navigator, "clipboard");
      });
    };
    button.addEventListener("click", stubClipboard, true);
    try {
      await demo.click(button);
      await expect(writeText).toHaveBeenCalledWith(DEMO_CODE);
      await expect(await canvas.findByRole("status")).toHaveTextContent(
        "Copied",
      );
    } finally {
      button.removeEventListener("click", stubClipboard, true);
    }
  }),
  render: (args) => (
    <div className="w-full max-w-md">
      <CodeBlock {...args} />
    </div>
  ),
  // The scripted click triggers the copy confirmation during visual captures.
  tags: ["demo", "visual-skip"],
};
