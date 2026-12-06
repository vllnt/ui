import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { expectUndefinedLabelsKeepDefaults } from "../../../lib/__tests__/undefined-labels";

import { type TreeNode, TreeView } from "./tree-view";

const NODES: TreeNode[] = [
  {
    id: "src",
    label: "src/",
    nodes: [
      {
        id: "components",
        label: "components/",
        nodes: [{ id: "button", label: "Button.tsx" }],
      },
      { id: "utils", label: "utils/" },
    ],
  },
  { disabled: true, id: "node_modules", label: "node_modules/" },
];

describe("TreeView", () => {
  it("renders only top-level nodes when nothing is expanded", () => {
    render(<TreeView nodes={NODES} />);
    expect(screen.getByText("src/")).toBeInTheDocument();
    expect(screen.getByText("node_modules/")).toBeInTheDocument();
    expect(screen.queryByText("components/")).toBeNull();
  });

  it("renders descendants when ancestors are in defaultExpanded", () => {
    render(<TreeView defaultExpanded={["src"]} nodes={NODES} />);
    expect(screen.getByText("components/")).toBeInTheDocument();
    expect(screen.getByText("utils/")).toBeInTheDocument();
    expect(screen.queryByText("Button.tsx")).toBeNull();
  });

  it("emits ARIA tree role and aria-expanded on branches", () => {
    render(<TreeView nodes={NODES} />);
    const tree = screen.getByRole("tree");
    expect(tree).toBeInTheDocument();
    const branch = screen.getByText("src/").closest("li");
    expect(branch).toHaveAttribute("aria-expanded", "false");
  });

  it("toggles expand on branch click", () => {
    render(<TreeView nodes={NODES} />);
    fireEvent.click(screen.getByText("src/"));
    expect(screen.getByText("components/")).toBeInTheDocument();
    fireEvent.click(screen.getByText("src/"));
    expect(screen.queryByText("components/")).toBeNull();
  });

  it("fires onSelect with the leaf id on click (single mode)", () => {
    const onSelect = vi.fn();
    render(
      <TreeView
        defaultExpanded={["src", "components"]}
        nodes={NODES}
        onSelect={onSelect}
      />,
    );
    fireEvent.click(screen.getByText("Button.tsx"));
    expect(onSelect).toHaveBeenCalledWith(["button"]);
  });

  it("toggles selection per-id when selectionMode is multiple", () => {
    const onSelect = vi.fn();
    render(
      <TreeView
        defaultExpanded={["src", "components"]}
        nodes={NODES}
        onSelect={onSelect}
        selectionMode="multiple"
      />,
    );
    fireEvent.click(screen.getByText("Button.tsx"));
    fireEvent.click(screen.getByText("utils/"));
    expect(onSelect).toHaveBeenLastCalledWith(["button", "utils"]);
    fireEvent.click(screen.getByText("Button.tsx"));
    expect(onSelect).toHaveBeenLastCalledWith(["utils"]);
  });

  it("ignores clicks on disabled nodes", () => {
    const onSelect = vi.fn();
    render(<TreeView nodes={NODES} onSelect={onSelect} />);
    fireEvent.click(screen.getByText("node_modules/"));
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("respects controlled expanded prop", () => {
    const onExpandedChange = vi.fn();
    const { rerender } = render(
      <TreeView
        expanded={[]}
        nodes={NODES}
        onExpandedChange={onExpandedChange}
      />,
    );
    fireEvent.click(screen.getByText("src/"));
    expect(onExpandedChange).toHaveBeenCalledWith(["src"]);
    expect(screen.queryByText("components/")).toBeNull();
    rerender(
      <TreeView
        expanded={["src"]}
        nodes={NODES}
        onExpandedChange={onExpandedChange}
      />,
    );
    expect(screen.getByText("components/")).toBeInTheDocument();
  });

  it("ArrowDown moves the active row", () => {
    const { container } = render(<TreeView nodes={NODES} />);
    const tree = container.querySelector("ul[role='tree']");
    expect(tree).not.toBeNull();
    if (!tree) return;
    expect(
      container.querySelector("[data-node-id='src'][data-active='true']"),
    ).toBeInTheDocument();
    fireEvent.keyDown(tree, { key: "ArrowDown" });
    expect(
      container.querySelector(
        "[data-node-id='node_modules'][data-active='true']",
      ),
    ).toBeInTheDocument();
  });

  it("Enter expands a branch and selects a leaf", () => {
    const onSelect = vi.fn();
    const { container } = render(
      <TreeView
        defaultExpanded={["src", "components"]}
        nodes={NODES}
        onSelect={onSelect}
      />,
    );
    const tree = container.querySelector("ul[role='tree']");
    if (!tree) return;
    fireEvent.keyDown(tree, { key: "ArrowDown" });
    fireEvent.keyDown(tree, { key: "ArrowDown" });
    fireEvent.keyDown(tree, { key: "Enter" });
    expect(onSelect).toHaveBeenCalledWith(["button"]);
  });
});

describe("TreeView active descendant", () => {
  it("points aria-activedescendant at the active treeitem as it moves", () => {
    render(<TreeView nodes={NODES} />);
    const tree = screen.getByRole("tree");
    const activeItem = () =>
      document.querySelector(
        `[id="${tree.getAttribute("aria-activedescendant") ?? ""}"]`,
      );
    expect(activeItem()).toHaveAttribute("data-node-id", "src");
    expect(activeItem()).toHaveAttribute("role", "treeitem");
    fireEvent.keyDown(tree, { key: "ArrowDown" });
    expect(activeItem()).toHaveAttribute("data-node-id", "node_modules");
  });
});

function activeNode() {
  const id = screen.getByRole("tree").getAttribute("aria-activedescendant");
  return document.querySelector<HTMLElement>(`[id="${id ?? ""}"]`)?.dataset
    .nodeId;
}

describe("TreeView APG navigation", () => {
  it("Home / End jump to the first / last visible row", () => {
    render(<TreeView defaultExpanded={["src"]} nodes={NODES} />);
    const tree = screen.getByRole("tree");
    fireEvent.keyDown(tree, { key: "End" });
    expect(activeNode()).toBe("node_modules");
    fireEvent.keyDown(tree, { key: "Home" });
    expect(activeNode()).toBe("src");
  });

  it("ArrowRight on an expanded branch moves to its first child", () => {
    render(<TreeView defaultExpanded={["src"]} nodes={NODES} />);
    const tree = screen.getByRole("tree");
    fireEvent.keyDown(tree, { key: "ArrowRight" });
    expect(activeNode()).toBe("components");
    fireEvent.keyDown(tree, { key: "ArrowLeft" });
    expect(activeNode()).toBe("src");
  });

  it("scrolls the active row into view", () => {
    const scrollIntoView = vi.fn();
    Object.defineProperty(HTMLElement.prototype, "scrollIntoView", {
      configurable: true,
      value: scrollIntoView,
      writable: true,
    });
    render(<TreeView nodes={NODES} />);
    const tree = screen.getByRole("tree");
    act(() => {
      tree.focus();
    });
    fireEvent.keyDown(tree, { key: "ArrowDown" });
    expect(scrollIntoView).toHaveBeenLastCalledWith({ block: "nearest" });
  });
});

it("keeps the default labels when a label is undefined (#1055)", () => {
  expectUndefinedLabelsKeepDefaults(
    (labels) => <TreeView labels={labels} nodes={NODES} />,
    { region: undefined },
  );
});
