// manual
import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, spyOn } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";
import { Button } from "../../atoms/button/button";

import { CodePlayground } from "./code-playground";

const headingTagOptions = ["h1", "h2", "h3", "h4", "h5", "h6"] as const;

const meta = {
  args: {
    children: "const greeting = 'Hello';\nconsole.log(greeting);",
    filename: "greeting.ts",
    language: "typescript",
    title: "Log a greeting",
  },
  argTypes: {
    as: {
      control: "select",
      description: "Override the rendered heading tag.",
      options: headingTagOptions,
    },
  },
  component: CodePlayground,
  title: "Content/CodePlayground",
} satisfies Meta<typeof CodePlayground>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const HeadingOverride: Story = { args: { as: "h2" } };

/** The copy button sends the source text and confirms that it was copied. */
export const CopySource: Story = {
  globals: { viewport: { isRotated: false, value: "mobile2" } },
  play: async ({ args, canvas, userEvent }) => {
    const writeText = spyOn(navigator.clipboard, "writeText");
    writeText.mockResolvedValue(undefined);
    try {
      await userEvent.click(canvas.getByRole("button", { name: "Copy code" }));
      await expect(await canvas.findByRole("button", { name: "Copied" })).toBeVisible();
      await expect(writeText).toHaveBeenCalledTimes(1);
      await expect(writeText).toHaveBeenCalledWith(args.children);
    } finally {
      writeText.mockRestore();
    }
  },
  tags: ["visual-skip"],
};

const DEMO_CODE = "const greeting = 'Hello';\nconsole.log(greeting);";

function CodePlaygroundDemo() {
  const [highlighted, setHighlighted] = useState(false);
  const [copiedSource, setCopiedSource] = useState(false);

  const statusText = copiedSource
    ? "Line 2 highlighted · Copied greeting.ts"
    : highlighted
      ? "Line 2 highlighted"
      : "Ready to inspect greeting.ts";

  return (
    <div
      className="mx-auto grid max-w-xl gap-3"
      onClickCapture={(event) => {
        const button =
          event.target instanceof Element
            ? event.target.closest('button[aria-label="Copy code"]')
            : null;
        if (button) setCopiedSource(true);
      }}
    >
      <div className="flex flex-wrap items-center gap-2">
        <Button
          aria-pressed={highlighted}
          onClick={() => setHighlighted((value) => !value)}
          size="sm"
          type="button"
          variant={highlighted ? "default" : "outline"}
        >
          Highlight line 2
        </Button>
        <span className="text-xs text-muted-foreground" role="status">
          {statusText}
        </span>
      </div>
      <div className="[&>div]:my-0">
        <CodePlayground
          filename="greeting.ts"
          highlightLines={highlighted ? [2] : []}
          language="typescript"
          showLineNumbers={highlighted}
          title="Log a greeting"
        >
          {DEMO_CODE}
        </CodePlayground>
      </div>
    </div>
  );
}

/** Highlights line 2 with line numbers and copies the snippet. */
export const Demo: Story = {
  parameters: { demo: { durationMs: 4700 } },
  play: demoPlay(async (demo, { canvas }) => {
    const status = canvas.getByRole("status");
    await expect(status).toHaveTextContent("Ready to inspect greeting.ts");
    await demo.click(canvas.getByRole("button", { name: "Highlight line 2" }));
    await expect(status).toHaveTextContent("Line 2 highlighted");

    const copyButton = canvas.getByRole("button", { name: "Copy code" });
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
    copyButton.addEventListener("click", stubClipboard, true);
    try {
      await demo.click(copyButton);
      await expect(writeText).toHaveBeenCalledWith(DEMO_CODE);
      await expect(
        await canvas.findByRole("button", { name: "Copied" }),
      ).toBeVisible();
      await expect(status).toHaveTextContent("Copied greeting.ts");
    } finally {
      copyButton.removeEventListener("click", stubClipboard, true);
    }
  }),
  render: () => <CodePlaygroundDemo />,
  tags: ["demo", "visual-skip"],
};
