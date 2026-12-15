import { createRef, useState } from "react";

import { fireEvent, screen } from "@testing-library/react-native";
import { lightTheme } from "@vllnt/ui-core";
import { AccessibilityInfo, Text, type View } from "react-native";

import {
  ThemeToggle,
  type ThemeToggleProps,
} from "../components/molecules/theme-toggle/theme-toggle";
import { interactionTokens } from "../primitives/interaction-state";
import {
  ThemeProvider,
  type ThemeSelection,
  useTheme,
} from "../theme/theme-provider";

import { renderThemed, styleOf, themed } from "./test-utils";

const EN: ThemeToggleProps["dict"] = {
  theme: {
    dark: "Dark",
    light: "Light",
    system: "System",
    toggle_theme: "Toggle theme",
  },
};

const FR: ThemeToggleProps["dict"] = {
  theme: {
    dark: "Sombre",
    light: "Clair",
    system: "Système",
    toggle_theme: "Changer de thème",
  },
};

const GLYPHS = { dark: "☾", light: "☀︎", system: "⚙︎" } as const;

async function flushAnnouncements(): Promise<void> {
  await Promise.resolve();
  await Promise.resolve();
}

function trigger(name = "Toggle theme"): unknown {
  return screen.getByRole("button", { name });
}

function openMenu(name = "Toggle theme") {
  fireEvent.press(trigger(name));
}

function choose(name: string) {
  fireEvent.press(screen.getByRole("radio", { name }));
}

/** An app that holds the choice and hands it to the provider and the toggle. */
function App() {
  const [scheme, setScheme] = useState<ThemeSelection>("light");
  return (
    <ThemeProvider colorScheme={scheme}>
      <Probe />
      <ThemeToggle dict={EN} onValueChange={setScheme} value={scheme} />
    </ThemeProvider>
  );
}

function Probe() {
  const { colorScheme } = useTheme();
  return <Text testID="probe">{colorScheme}</Text>;
}

afterEach(() => {
  jest.restoreAllMocks();
  jest.clearAllMocks();
});

describe("ThemeToggle trigger", () => {
  it("is a button named by the dictionary and speaks the chosen theme", () => {
    renderThemed(<ThemeToggle dict={EN} />);

    expect(trigger()).toHaveAccessibilityValue({ text: "System" });
    expect(trigger()).toBeEnabled();
    expect(trigger()).toBeCollapsed();
  });

  it("keeps the 44 pt target floor", () => {
    renderThemed(<ThemeToggle dict={EN} />);

    const { targetMin } = interactionTokens(lightTheme);
    expect(styleOf(trigger()).height).toBeGreaterThanOrEqual(targetMin);
    expect(styleOf(trigger()).width).toBeGreaterThanOrEqual(targetMin);
  });

  it.each(Object.entries(GLYPHS) as [ThemeSelection, string][])(
    "shows the %s glyph and speaks its name",
    (value, glyph) => {
      renderThemed(<ThemeToggle dict={EN} value={value} />);

      expect(screen.getByText(glyph)).toBeTruthy();
      expect(trigger()).toHaveAccessibilityValue({
        text: EN.theme[value],
      });
    },
  );

  it("starts on system, or on the default value", () => {
    renderThemed(<ThemeToggle defaultValue="dark" dict={EN} />);

    expect(screen.getByText(GLYPHS.dark)).toBeTruthy();
  });

  it("takes its labels from the dictionary", () => {
    renderThemed(<ThemeToggle dict={FR} value="dark" />);

    expect(trigger("Changer de thème")).toHaveAccessibilityValue({
      text: "Sombre",
    });
  });

  it("forwards the ref to the button", () => {
    const ref = createRef<View>();
    renderThemed(<ThemeToggle dict={EN} ref={ref} />);

    expect(ref.current).not.toBeNull();
  });
});

describe("ThemeToggle menu", () => {
  it("stays closed until the button is pressed", () => {
    renderThemed(<ThemeToggle dict={EN} />);

    expect(screen.queryByRole("radio")).toBeNull();
  });

  it("opens a menu of the three themes with the chosen one checked", () => {
    renderThemed(<ThemeToggle dict={EN} value="dark" />);
    openMenu();

    const rows = screen.getAllByRole("radio");
    expect(rows).toHaveLength(3);
    expect(rows[0]).toHaveTextContent(/^Light/);
    expect(rows[1]).toHaveTextContent(/^Dark/);
    expect(rows[2]).toHaveTextContent(/^System/);
    expect(screen.getByRole("radio", { name: "Dark" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "Light" })).not.toBeChecked();
    expect(screen.getByRole("radio", { name: "System" })).not.toBeChecked();
    expect(trigger()).toBeExpanded();
  });

  it("titles the menu with the toggle label and names the cancel button", () => {
    renderThemed(<ThemeToggle dict={EN} />);
    openMenu();

    expect(screen.getByRole("header", { name: "Toggle theme" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Cancel" })).toBeTruthy();
  });

  it("takes the cancel label from a prop", () => {
    renderThemed(<ThemeToggle cancelLabel="Annuler" dict={FR} />);
    openMenu("Changer de thème");

    expect(screen.getByRole("button", { name: "Annuler" })).toBeTruthy();
    expect(screen.getByRole("radio", { name: "Clair" })).toBeTruthy();
  });

  it("closes on cancel and changes nothing", () => {
    const onValueChange = jest.fn();
    renderThemed(<ThemeToggle dict={EN} onValueChange={onValueChange} />);
    openMenu();
    fireEvent.press(screen.getByRole("button", { name: "Cancel" }));

    expect(screen.queryByRole("radio")).toBeNull();
    expect(onValueChange).not.toHaveBeenCalled();
    expect(screen.getByText(GLYPHS.system)).toBeTruthy();
  });
});

describe("ThemeToggle choice", () => {
  it("updates its own glyph and value when uncontrolled, and closes", () => {
    const onValueChange = jest.fn();
    renderThemed(<ThemeToggle dict={EN} onValueChange={onValueChange} />);
    openMenu();
    choose("Dark");

    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(onValueChange).toHaveBeenCalledWith("dark");
    expect(screen.queryByRole("radio")).toBeNull();
    expect(screen.getByText(GLYPHS.dark)).toBeTruthy();
    expect(trigger()).toHaveAccessibilityValue({ text: "Dark" });
  });

  it("waits for the app to pass the new value when controlled", () => {
    const onValueChange = jest.fn();
    renderThemed(
      <ThemeToggle dict={EN} onValueChange={onValueChange} value="light" />,
    );
    openMenu();
    choose("Dark");

    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(onValueChange).toHaveBeenCalledWith("dark");
    expect(screen.getByText(GLYPHS.light)).toBeTruthy();
    expect(screen.queryByText(GLYPHS.dark)).toBeNull();
  });

  it("closes without a change callback when the chosen theme is picked again", () => {
    const onValueChange = jest.fn();
    renderThemed(
      <ThemeToggle dict={EN} onValueChange={onValueChange} value="light" />,
    );
    openMenu();
    choose("Light");

    expect(onValueChange).not.toHaveBeenCalled();
    expect(screen.queryByRole("radio")).toBeNull();
  });

  it("drives the ThemeProvider colour scheme through the app's state", () => {
    renderThemed(<App />);
    expect(screen.getByTestId("probe")).toHaveTextContent("light");

    openMenu();
    choose("Dark");

    expect(screen.getByTestId("probe")).toHaveTextContent("dark");
    expect(screen.getByText(GLYPHS.dark)).toBeTruthy();
  });
});

describe("ThemeToggle announcements", () => {
  it("is silent on the first render", async () => {
    const speak = jest.spyOn(AccessibilityInfo, "announceForAccessibility");
    renderThemed(<ThemeToggle dict={EN} value="dark" />);
    await flushAnnouncements();

    expect(speak).not.toHaveBeenCalled();
  });

  it("announces the new theme once when the user picks it", async () => {
    const speak = jest.spyOn(AccessibilityInfo, "announceForAccessibility");
    renderThemed(<ThemeToggle dict={EN} />);
    openMenu();
    choose("Dark");
    await flushAnnouncements();

    expect(speak).toHaveBeenCalledTimes(1);
    expect(speak).toHaveBeenCalledWith("Dark");
  });

  it("announces the picked theme in the dictionary's language", async () => {
    const speak = jest.spyOn(AccessibilityInfo, "announceForAccessibility");
    renderThemed(<ThemeToggle dict={FR} value="light" />);
    openMenu("Changer de thème");
    choose("Sombre");
    await flushAnnouncements();

    expect(speak).toHaveBeenCalledTimes(1);
    expect(speak).toHaveBeenCalledWith("Sombre");
  });

  it("announces once when the app feeds the picked value back", async () => {
    const speak = jest.spyOn(AccessibilityInfo, "announceForAccessibility");
    renderThemed(<App />);
    openMenu();
    choose("Dark");
    await flushAnnouncements();

    expect(screen.getByTestId("probe")).toHaveTextContent("dark");
    expect(speak).toHaveBeenCalledTimes(1);
    expect(speak).toHaveBeenCalledWith("Dark");
  });

  it("stays silent when the app sets the value, such as a saved theme", async () => {
    const speak = jest.spyOn(AccessibilityInfo, "announceForAccessibility");
    renderThemed(<ThemeToggle dict={FR} value="light" />);
    await flushAnnouncements();
    screen.rerender(themed(<ThemeToggle dict={FR} value="dark" />));
    await flushAnnouncements();

    expect(trigger("Changer de thème")).toHaveAccessibilityValue({
      text: "Sombre",
    });
    expect(speak).not.toHaveBeenCalled();
  });

  it("stays silent when the same theme is picked again", async () => {
    const speak = jest.spyOn(AccessibilityInfo, "announceForAccessibility");
    renderThemed(<ThemeToggle dict={EN} value="light" />);
    openMenu();
    choose("Light");
    await flushAnnouncements();

    expect(speak).not.toHaveBeenCalled();
  });
});
