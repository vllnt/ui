import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  AdapterLink,
  useNavigate,
  usePathname,
  useSearchParams as useSearchParameters,
} from "../lib/ui-adapter";

import { NextAdapter } from "./next";

const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));

vi.mock("next/navigation", () => ({
  usePathname: () => "/next-path",
  useRouter: () => router,
  useSearchParams: () => new URLSearchParams("view=grid"),
}));

function Probe() {
  const navigate = useNavigate();
  return (
    <div>
      <output data-testid="pathname">{usePathname()}</output>
      <output data-testid="query">{useSearchParameters().toString()}</output>
      <button
        onClick={() => {
          navigate("/a");
        }}
        type="button"
      >
        push
      </button>
      <button
        onClick={() => {
          navigate("/b", { replace: true, scroll: false });
        }}
        type="button"
      >
        replace
      </button>
    </div>
  );
}

beforeEach(() => {
  router.push.mockClear();
  router.replace.mockClear();
});

describe("NextAdapter", () => {
  it("reads the path and query from next/navigation", () => {
    render(
      <NextAdapter>
        <Probe />
      </NextAdapter>,
    );
    expect(screen.getByTestId("pathname")).toHaveTextContent("/next-path");
    expect(screen.getByTestId("query")).toHaveTextContent("view=grid");
  });

  it("maps navigate to router.push and router.replace with scroll", () => {
    render(
      <NextAdapter>
        <Probe />
      </NextAdapter>,
    );
    fireEvent.click(screen.getByRole("button", { name: "push" }));
    expect(router.push).toHaveBeenCalledWith("/a", { scroll: true });
    expect(router.replace).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "replace" }));
    expect(router.replace).toHaveBeenCalledWith("/b", { scroll: false });
    expect(router.push).toHaveBeenCalledTimes(1);
  });

  it("renders links through next/link", () => {
    render(
      <NextAdapter>
        <AdapterLink href="/docs" prefetch={false}>
          Docs
        </AdapterLink>
      </NextAdapter>,
    );
    const link = screen.getByRole("link", { name: "Docs" });
    expect(link).toHaveAttribute("href", "/docs");
    expect(link).not.toHaveAttribute("prefetch");
  });
});
