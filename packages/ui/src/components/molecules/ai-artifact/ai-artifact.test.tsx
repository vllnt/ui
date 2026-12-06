import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import type { ComponentProps, ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { expectUndefinedLabelsKeepDefaults } from "../../../lib/__tests__/undefined-labels";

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

type ClipboardLike = {
  writeText: (value: string) => Promise<void>;
};

function setClipboard(clipboard: ClipboardLike | undefined): () => void {
  const original = Object.getOwnPropertyDescriptor(navigator, "clipboard");
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: clipboard,
    writable: true,
  });
  return () => {
    if (original) {
      Object.defineProperty(navigator, "clipboard", original);
    } else {
      Reflect.deleteProperty(navigator, "clipboard");
    }
  };
}

const VALUE = "const greet = (name: string) => `Hello, ${name}`;";

const noopRestoreClipboard = (): void => undefined;

const withToolbar = (
  button: ReactNode,
  props?: Partial<ComponentProps<typeof AIArtifact>>,
) =>
  render(
    <AIArtifact title="Doc" value={VALUE} {...props}>
      <AIArtifactToolbar>{button}</AIArtifactToolbar>
    </AIArtifact>,
  );

describe("AIArtifact", () => {
  it("renders the title and language badge", () => {
    render(
      <AIArtifact language="tsx" title="UserProfile.tsx" value={VALUE}>
        <AIArtifactContent>{VALUE}</AIArtifactContent>
      </AIArtifact>,
    );
    expect(
      screen.getByRole("heading", { level: 3, name: "UserProfile.tsx" }),
    ).toBeInTheDocument();
    expect(screen.getByText("tsx")).toBeInTheDocument();
  });

  it("emits data-type and aria-label, falling back to the type as badge", () => {
    const { container } = render(
      <AIArtifact title="Doc" type="document" value="" />,
    );
    const section = container.querySelector("section");
    expect(section).toHaveAttribute("data-type", "document");
    expect(section).toHaveAttribute("aria-label", "Doc");
    expect(screen.getByText("document")).toBeInTheDocument();
  });

  describe("AIArtifactCopyButton", () => {
    let restoreClipboard: () => void = noopRestoreClipboard;
    const writeText = vi.fn<(value: string) => Promise<void>>();

    beforeEach(() => {
      writeText.mockReset();
      writeText.mockResolvedValue();
      restoreClipboard = setClipboard({ writeText });
    });

    afterEach(() => {
      restoreClipboard();
      Reflect.deleteProperty(document, "execCommand");
    });

    it("writes the value to the clipboard and flips the label", async () => {
      withToolbar(<AIArtifactCopyButton />);
      fireEvent.click(screen.getByRole("button", { name: "Copy" }));
      await waitFor(() => {
        expect(writeText).toHaveBeenCalledWith(VALUE);
      });
      await screen.findByRole("button", { name: "Copied" });
    });

    it("copies through the textarea fallback when the Clipboard API is missing", async () => {
      const execCommand = vi.fn<(command: string) => boolean>(() => true);
      Object.defineProperty(document, "execCommand", {
        configurable: true,
        value: execCommand,
        writable: true,
      });
      restoreClipboard();
      restoreClipboard = setClipboard(undefined);
      withToolbar(<AIArtifactCopyButton />);
      fireEvent.click(screen.getByRole("button", { name: "Copy" }));
      await screen.findByRole("button", { name: "Copied" });
      expect(execCommand).toHaveBeenCalledWith("copy");
    });

    it("keeps the Copy label when neither copy path works", async () => {
      const execCommand = vi.fn<(command: string) => boolean>(() => false);
      Object.defineProperty(document, "execCommand", {
        configurable: true,
        value: execCommand,
        writable: true,
      });
      restoreClipboard();
      restoreClipboard = setClipboard(undefined);
      withToolbar(<AIArtifactCopyButton />);
      await act(async () => {
        fireEvent.click(screen.getByRole("button", { name: "Copy" }));
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
      expect(execCommand).toHaveBeenCalledWith("copy");
      expect(
        screen.queryByRole("button", { name: "Copied" }),
      ).not.toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Copy" })).toBeInTheDocument();
    });

    it("does not fire the reset timer after the artifact unmounts", async () => {
      const errorSpy = vi.spyOn(console, "error").mockImplementation(vi.fn());
      const { unmount } = withToolbar(<AIArtifactCopyButton />);
      fireEvent.click(screen.getByRole("button", { name: "Copy" }));
      await screen.findByRole("button", { name: "Copied" });
      unmount();
      await new Promise((resolve) => setTimeout(resolve, 2100));
      expect(errorSpy).not.toHaveBeenCalled();
      errorSpy.mockRestore();
    });
  });

  it("AIArtifactEditButton renders nothing without onEdit", () => {
    withToolbar(<AIArtifactEditButton />);
    expect(
      screen.queryByRole("button", { name: "Edit" }),
    ).not.toBeInTheDocument();
  });

  it("AIArtifactEditButton invokes onEdit when clicked", () => {
    const onEdit = vi.fn();
    withToolbar(<AIArtifactEditButton />, { onEdit });
    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    expect(onEdit).toHaveBeenCalledTimes(1);
  });

  it("AIArtifactDownloadButton creates an object URL and clicks an anchor", () => {
    const createObjectURL = vi.fn(() => "blob:mock");
    const revokeObjectURL = vi.fn();
    Object.defineProperty(URL, "createObjectURL", {
      configurable: true,
      value: createObjectURL,
    });
    Object.defineProperty(URL, "revokeObjectURL", {
      configurable: true,
      value: revokeObjectURL,
    });
    withToolbar(<AIArtifactDownloadButton />, { title: "UserProfile" });
    fireEvent.click(screen.getByRole("button", { name: "Download" }));
    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(revokeObjectURL).toHaveBeenCalledTimes(1);
  });

  it("AIArtifactDownloadButton slugifies the title and trims hyphens", () => {
    Object.defineProperty(URL, "createObjectURL", {
      configurable: true,
      value: vi.fn(() => "blob:mock"),
    });
    Object.defineProperty(URL, "revokeObjectURL", {
      configurable: true,
      value: vi.fn(),
    });
    const downloads: string[] = [];
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(function record(this: HTMLAnchorElement) {
        downloads.push(this.download);
      });
    withToolbar(<AIArtifactDownloadButton />, {
      title: `  ${"-".repeat(20_000)}User Profile!!${"-".repeat(20_000)}  `,
    });
    const start = performance.now();
    fireEvent.click(screen.getByRole("button", { name: "Download" }));
    expect(performance.now() - start).toBeLessThan(1000);
    expect(downloads[0]).toMatch(/^user-profile\./);
    click.mockRestore();
  });

  it("AIArtifactFullscreenButton toggles the data-fullscreen attribute", () => {
    const { container } = withToolbar(<AIArtifactFullscreenButton />);
    const section = container.querySelector("section");
    expect(section).toHaveAttribute("data-fullscreen", "false");
    fireEvent.click(screen.getByRole("button", { name: "Enter fullscreen" }));
    expect(section).toHaveAttribute("data-fullscreen", "true");
    expect(
      screen.getByRole("button", { name: "Exit fullscreen" }),
    ).toBeInTheDocument();
  });

  it("AIArtifactVersion marks the active version with aria-current and forwards onClick", () => {
    const onClick = vi.fn();
    render(
      <AIArtifact title="Doc" value="">
        <AIArtifactVersions>
          <AIArtifactVersion label="v1" onClick={onClick} />
          <AIArtifactVersion active label="v2" />
        </AIArtifactVersions>
      </AIArtifact>,
    );
    expect(screen.getByRole("button", { name: "v1" })).not.toHaveAttribute(
      "aria-current",
    );
    expect(screen.getByRole("button", { name: "v2" })).toHaveAttribute(
      "aria-current",
      "true",
    );
    fireEvent.click(screen.getByRole("button", { name: "v1" }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});

describe("AIArtifactContent keyboard access", () => {
  it("lets keyboard users focus and scroll the payload", () => {
    render(<AIArtifactContent data-testid="payload">body</AIArtifactContent>);
    expect(screen.getByTestId("payload")).toHaveAttribute("tabindex", "0");
  });
});

describe("AIArtifactContent label", () => {
  it("takes its region name from the artifact labels", () => {
    render(
      <AIArtifact labels={{ content: "Contenu" }} title="Doc" value="">
        <AIArtifactContent>body</AIArtifactContent>
      </AIArtifact>,
    );
    expect(screen.getByRole("region", { name: "Contenu" })).toBeInTheDocument();
  });
});

it("keeps the default labels when a label is undefined (#1055)", () => {
  expectUndefinedLabelsKeepDefaults(
    (labels) => (
      <AIArtifact labels={labels} title="Doc" value={VALUE}>
        <AIArtifactToolbar>
          <AIArtifactCopyButton />
        </AIArtifactToolbar>
      </AIArtifact>
    ),
    {
      content: undefined,
      copied: undefined,
      copy: undefined,
      download: undefined,
      edit: undefined,
      enterFullscreen: undefined,
      exitFullscreen: undefined,
      versions: undefined,
    },
  );
});
