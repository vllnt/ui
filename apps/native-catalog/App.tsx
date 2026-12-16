import { useState } from "react";

import {
  Heading,
  Text,
  ThemeProvider,
  type ThemeSelection,
  useTheme,
} from "@vllnt/ui-native";
import { StatusBar } from "expo-status-bar";
import { ScrollView, View } from "react-native";

import { AllComponentsSection } from "./all-components";
import { nativeComponentCount } from "./catalog-metadata";
import {
  CardSection,
  type CatalogView,
  CompositeSection,
  DataSection,
  FormSection,
  FoundationSection,
  LayoutSection,
  NavigationSection,
  OverlaySection,
  ThemeSection,
  ViewSection,
} from "./catalog-sections";
import { GlassSection } from "./glass-section";

function CatalogContent({
  onThemeChange,
  themeSelection,
}: {
  readonly onThemeChange: (selection: ThemeSelection) => void;
  readonly themeSelection: ThemeSelection;
}) {
  const theme = useTheme();
  const [presses, setPresses] = useState(0);
  const [alertsEnabled, setAlertsEnabled] = useState(true);
  const [view, setView] = useState<CatalogView>("highlights");
  const incrementPresses = () => {
    setPresses((value) => value + 1);
  };

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={{ backgroundColor: theme.colors.background }}
    >
      <StatusBar style={theme.colorScheme === "dark" ? "light" : "dark"} />
      <View
        style={{
          gap: theme.spacing[8],
          paddingBottom: theme.spacing[16],
          paddingHorizontal: theme.spacing[4],
          paddingTop: theme.spacing[12],
        }}
      >
        <View style={{ gap: theme.spacing[2] }}>
          <Heading level={1} size={2}>
            VLLNT UI Native
          </Heading>
          <Text tone="muted">
            Published on npm as @vllnt/ui-native · {nativeComponentCount} native
            component modules. This catalog is a representative interaction
            sample, not a full visual or device-accessibility audit.
          </Text>
        </View>
        <ThemeSection onChange={onThemeChange} selection={themeSelection} />
        <ViewSection onChange={setView} selection={view} />
        {view === "all" ? (
          <AllComponentsSection />
        ) : (
          <>
            <FoundationSection onPress={incrementPresses} presses={presses} />
            <GlassSection />
            <LayoutSection />
            <FormSection
              enabled={alertsEnabled}
              onEnabledChange={setAlertsEnabled}
            />
            <DataSection />
            <NavigationSection />
            <OverlaySection />
            <CompositeSection />
            <CardSection onPress={incrementPresses} />
          </>
        )}
      </View>
    </ScrollView>
  );
}
CatalogContent.displayName = "CatalogContent";

export default function App() {
  const [themeSelection, setThemeSelection] =
    useState<ThemeSelection>("system");

  return (
    <ThemeProvider colorScheme={themeSelection}>
      <CatalogContent
        onThemeChange={setThemeSelection}
        themeSelection={themeSelection}
      />
    </ThemeProvider>
  );
}
