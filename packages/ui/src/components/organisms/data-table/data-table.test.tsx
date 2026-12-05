import type { ColumnDef } from "@tanstack/react-table";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { DataTable } from "./data-table";

type Invoice = {
  customer: string;
  revenue: number;
  status: string;
};

const columns: ColumnDef<Invoice>[] = [
  { accessorKey: "customer", header: "Customer" },
  { accessorKey: "status", header: "Status" },
  { accessorKey: "revenue", header: "Revenue" },
];

const data: Invoice[] = [
  { customer: "Acme", revenue: 4100, status: "active" },
  { customer: "Beacon", revenue: 1800, status: "trial" },
  { customer: "Delta", revenue: 950, status: "paused" },
];

describe("DataTable", () => {
  it("renders rows and sorts them when clicking a sortable header", () => {
    const { container } = render(<DataTable columns={columns} data={data} />);
    expect(screen.getByText("Acme")).toBeVisible();
    expect(screen.getByText("Beacon")).toBeVisible();
    const revenueHeader = screen.getByRole("button", { name: /revenue/i });
    fireEvent.click(revenueHeader);
    fireEvent.click(revenueHeader);
    expect(container.querySelector("tbody tr")).toHaveTextContent("Delta");
  });

  it("filters rows through the search input", () => {
    render(
      <DataTable
        columns={columns}
        data={data}
        searchPlaceholder="Search customers"
      />,
    );
    fireEvent.change(screen.getByPlaceholderText("Search customers"), {
      target: { value: "Beacon" },
    });
    expect(screen.getByText("Beacon")).toBeVisible();
    expect(screen.queryByText("Acme")).toBeNull();
  });

  it("names the search input", () => {
    render(<DataTable columns={columns} data={data} />);
    expect(
      screen.getByRole("textbox", { name: "Search table" }),
    ).toBeInTheDocument();
  });

  it("lets the search input name be overridden", () => {
    render(
      <DataTable
        columns={columns}
        data={data}
        searchAriaLabel="Rechercher des clients"
      />,
    );
    expect(
      screen.getByRole("textbox", { name: "Rechercher des clients" }),
    ).toBeInTheDocument();
  });

  it("supports row selection", () => {
    render(<DataTable columns={columns} data={data} enableSelection={true} />);
    fireEvent.click(screen.getByLabelText("Select row 1"));
    expect(screen.getByText("1 selected")).toBeVisible();
  });

  it("names each column filter trigger", () => {
    render(
      <DataTable
        columns={columns}
        data={data}
        filterableColumns={[
          {
            columnId: "status",
            label: "Status",
            options: [{ label: "Active", value: "active" }],
          },
        ]}
      />,
    );
    expect(
      screen.getByRole("combobox", { name: "Filter by Status" }),
    ).toBeInTheDocument();
  });

  it("narrows the rows with a column filter and resets with the All option", () => {
    render(
      <DataTable
        columns={columns}
        data={data}
        filterableColumns={[
          {
            columnId: "status",
            label: "Status",
            options: [
              { label: "Active", value: "active" },
              { label: "Trial", value: "trial" },
            ],
          },
        ]}
      />,
    );
    const filter = screen.getByRole("combobox", { name: "Filter by Status" });
    expect(filter).toHaveValue("all");
    expect(
      screen.getByRole("option", { name: "All Status" }),
    ).toBeInTheDocument();

    fireEvent.change(filter, { target: { value: "trial" } });
    expect(filter).toHaveValue("trial");
    expect(screen.getByText("Beacon")).toBeVisible();
    expect(screen.queryByText("Acme")).toBeNull();

    fireEvent.change(filter, { target: { value: "all" } });
    expect(screen.getByText("Acme")).toBeVisible();
    expect(screen.getByText("Delta")).toBeVisible();
  });
});

describe("DataTable filter names", () => {
  it("lets each filter override its trigger name", () => {
    render(
      <DataTable
        columns={columns}
        data={data}
        filterableColumns={[
          {
            ariaLabel: "Filtrer par statut",
            columnId: "status",
            label: "Statut",
            options: [{ label: "Actif", value: "active" }],
          },
        ]}
      />,
    );
    expect(
      screen.getByRole("combobox", { name: "Filtrer par statut" }),
    ).toBeInTheDocument();
  });

  it("exposes aria-sort on sortable headers", () => {
    render(<DataTable columns={columns} data={data} />);
    const header = screen.getByRole("columnheader", { name: /revenue/i });
    expect(header).toHaveAttribute("aria-sort", "none");
    fireEvent.click(screen.getByRole("button", { name: /revenue/i }));
    expect(header).toHaveAttribute("aria-sort", "descending");
    fireEvent.click(screen.getByRole("button", { name: /revenue/i }));
    expect(header).toHaveAttribute("aria-sort", "ascending");
  });

  it("omits aria-sort on columns that cannot sort", () => {
    render(
      <DataTable
        columns={[
          { accessorKey: "customer", enableSorting: false, header: "Customer" },
        ]}
        data={data}
      />,
    );
    expect(
      screen.getByRole("columnheader", { name: /customer/i }),
    ).not.toHaveAttribute("aria-sort");
  });
});
