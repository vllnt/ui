import { act } from "react";

import { render, screen, waitFor } from "@testing-library/react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  THEME_CUSTOM_STYLE_ID,
  THEME_PRESET_STORAGE_KEY,
} from "../../../lib/theme-presets";

import { ThemePresetProvider } from "./theme-preset-provider";

beforeEach(() => {
  localStorage.clear();
  delete document.documentElement.dataset.theme;
  document.querySelector(`#${THEME_CUSTOM_STYLE_ID}`)?.remove();
});

describe("ThemePresetProvider", () => {
  it("renders its children", () => {
    render(<ThemePresetProvider>child</ThemePresetProvider>);
    expect(screen.getByText("child")).toBeInTheDocument();
  });

  it("server-renders a script containing data-theme and localStorage (FOUC restore)", () => {
    const container = document.createElement("div");
    container.innerHTML = renderToString(
      <ThemePresetProvider>content</ThemePresetProvider>,
    );
    const script = container.querySelector("script");
    expect(script).not.toBeNull();
    expect(script?.innerHTML).toContain("data-theme");
    expect(script?.innerHTML).toContain("localStorage");
    expect(script?.innerHTML).not.toMatch(/<\/|[\u2028\u2029]/);
  });

  it("hydrates the server script without errors, then drops it", async () => {
    const container = document.createElement("div");
    document.body.append(container);
    container.innerHTML = renderToString(
      <ThemePresetProvider>content</ThemePresetProvider>,
    );
    const error = vi.spyOn(console, "error").mockImplementation(() => null);
    const root = await act(async () =>
      hydrateRoot(
        container,
        <ThemePresetProvider>content</ThemePresetProvider>,
      ),
    );

    expect(error).not.toHaveBeenCalled();
    expect(container.querySelector("script")).toBeNull();
    expect(container).toHaveTextContent("content");
    error.mockRestore();
    act(() => {
      root.unmount();
    });
    container.remove();
  });

  it("renders no script on a client-only render, where React would never run it", () => {
    const { container } = render(
      <ThemePresetProvider>content</ThemePresetProvider>,
    );
    expect(container.querySelector("script")).toBeNull();
  });

  it("seeds data-theme from defaultPreset when no stored value exists", async () => {
    render(
      <ThemePresetProvider defaultPreset="matrix">child</ThemePresetProvider>,
    );
    await waitFor(() => {
      expect(document.documentElement.dataset.theme).toBe("matrix");
    });
  });

  it("does not override a stored preset with defaultPreset", async () => {
    localStorage.setItem(THEME_PRESET_STORAGE_KEY, "dracula");
    render(
      <ThemePresetProvider defaultPreset="matrix">child</ThemePresetProvider>,
    );
    await waitFor(() => {
      expect(document.documentElement.dataset.theme).not.toBe("matrix");
    });
  });
});
