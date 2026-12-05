import type { ColumnDef } from "@tanstack/react-table";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, waitFor, within } from "storybook/test";

import { demoPlay } from "../../../../.storybook/demo";

import { StatusIndicator } from "../../atoms/status-indicator/status-indicator";
import { DataTable } from "./data-table";

type Workspace = {
  seats: number;
  status: string;
  workspace: string;
};

const columns: ColumnDef<Workspace>[] = [
  {
    accessorKey: "workspace",
    header: "Workspace",
  },
  {
    accessorKey: "status",
    cell: ({ row }) => (
      <StatusIndicator
        tone={
          row.original.status === "active"
            ? "success"
            : row.original.status === "trial"
              ? "info"
              : "warning"
        }
      >
        {row.original.status}
      </StatusIndicator>
    ),
    header: "Status",
  },
  {
    accessorKey: "seats",
    header: "Seats",
  },
];

const data: Workspace[] = [
  { seats: 142, status: "active", workspace: "Northstar" },
  { seats: 28, status: "trial", workspace: "Signal" },
  { seats: 11, status: "paused", workspace: "Helix" },
  { seats: 63, status: "active", workspace: "Comet" },
];

function DataTableStory() {
  return (
    <DataTable
      columns={columns}
      data={data}
      enableSelection={true}
      filterableColumns={[
        {
          columnId: "status",
          label: "status",
          options: [
            { label: "Active", value: "active" },
            { label: "Trial", value: "trial" },
            { label: "Paused", value: "paused" },
          ],
        },
      ]}
      searchPlaceholder="Search workspaces"
    />
  );
}

const meta = {
  component: DataTableStory,
  title: "Data/DataTable",
} satisfies Meta<typeof DataTableStory>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/**
 * Animated demo for the docs site (`globals=demo:true`); without that global
 * it runs at full speed as an interaction test. It searches for active
 * workspaces, sorts them by name and selects them all.
 */
export const Demo: Story = {
  parameters: { demo: { durationMs: 7000 } },
  play: demoPlay(async (demo, { canvas }) => {
    const workspaceNames = () =>
      canvas
        .getAllByRole("row")
        .slice(1)
        .map((row) => within(row).getAllByRole("cell")[1]?.textContent);
    // The search box has no accessible name yet, only a placeholder.
    await demo.type(canvas.getByRole("textbox"), "active");
    await waitFor(() =>
      expect(workspaceNames()).toEqual(["Northstar", "Comet"]),
    );
    await demo.click(canvas.getByRole("button", { name: "Workspace" }));
    await waitFor(() =>
      expect(workspaceNames()).toEqual(["Comet", "Northstar"]),
    );
    await expect(
      canvas.getByRole("columnheader", { name: "Workspace" }),
    ).toHaveAttribute("aria-sort", "ascending");
    const selectAll = canvas.getByRole("checkbox", { name: "Select all rows" });
    await demo.click(selectAll);
    await expect(selectAll).toBeChecked();
    for (const row of canvas.getAllByRole("row").slice(1)) {
      await expect(within(row).getByRole("checkbox")).toBeChecked();
    }
  }),
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
