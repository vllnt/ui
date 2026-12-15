import { useState } from "react";

import {
  Button,
  type Material,
  Text,
  ThemeProvider,
  type ThemeSelection,
  useGlassAvailability,
  useTheme,
} from "@vllnt/ui-native";
import { View } from "react-native";

import { Row, Section } from "./catalog-sections";
import { GlassOverlays } from "./glass-overlays";
import { GlassStages } from "./glass-stages";

type Scheme = Exclude<ThemeSelection, "system">;

/** One button in a row of exclusive choices. */
type ChoiceOption<Value> = {
  readonly label: string;
  readonly value: Value;
};

const SCHEME_OPTIONS = [
  { label: "Light scheme", value: "light" },
  { label: "Dark scheme", value: "dark" },
] as const satisfies readonly ChoiceOption<Scheme>[];
const GLASS_OPTIONS = [
  { label: "Glass on", value: true },
  { label: "Glass off", value: false },
] as const satisfies readonly ChoiceOption<boolean>[];
const MATERIAL_OPTIONS = [
  { label: "Material glass", value: "glass" },
  { label: "Material solid", value: "solid" },
] as const satisfies readonly ChoiceOption<Material>[];

/** Props for {@link Choice}. */
type ChoiceProps<Value extends boolean | string> = {
  readonly onChange: (value: Value) => void;
  readonly options: readonly ChoiceOption<Value>[];
  readonly value: Value;
};

/** A row of buttons where the one matching `value` shows as selected. */
function Choice<Value extends boolean | string>({
  onChange,
  options,
  value,
}: ChoiceProps<Value>) {
  return (
    <Row>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Button
            accessibilityState={{ selected }}
            key={option.label}
            onPress={() => {
              onChange(option.value);
            }}
            size="sm"
            variant={selected ? "default" : "outline"}
          >
            {option.label}
          </Button>
        );
      })}
    </Row>
  );
}
Choice.displayName = "Choice";

/** Says what the surfaces below draw as now, glass or the solid fallback. */
function DrawnAs({ material }: { readonly material: Material }) {
  const available = useGlassAvailability();
  const drawn = material === "glass" && available ? "glass" : "solid";
  return (
    <Text size="small" tone="muted">
      {`Drawn as: ${drawn}`}
    </Text>
  );
}
DrawnAs.displayName = "DrawnAs";

/**
 * The part of the section that follows the chosen scheme and glass switch. It
 * sits inside its own `ThemeProvider`, so it reads that theme for the page
 * color around the stages.
 */
function GlassPreview({ material }: { readonly material: Material }) {
  const theme = useTheme();
  return (
    <View
      style={{
        backgroundColor: theme.colors.background,
        borderRadius: theme.radius.lg,
        gap: theme.spacing[3],
        padding: theme.spacing[3],
      }}
    >
      <DrawnAs material={material} />
      <GlassStages material={material} />
      <GlassOverlays material={material} />
    </View>
  );
}
GlassPreview.displayName = "GlassPreview";

/**
 * Every glass component over a busy backdrop, with switches for the color
 * scheme, `ThemeProvider glass` and `material`. The scheme follows the app
 * until the first press.
 */
export function GlassSection() {
  const theme = useTheme();
  const [scheme, setScheme] = useState<Scheme>();
  const [glass, setGlass] = useState(true);
  const [material, setMaterial] = useState<Material>("glass");

  return (
    <Section title="Glass">
      <Choice
        onChange={setScheme}
        options={SCHEME_OPTIONS}
        value={scheme ?? theme.colorScheme}
      />
      <Choice onChange={setGlass} options={GLASS_OPTIONS} value={glass} />
      <Choice
        onChange={setMaterial}
        options={MATERIAL_OPTIONS}
        value={material}
      />
      <ThemeProvider colorScheme={scheme ?? theme.colorScheme} glass={glass}>
        <GlassPreview material={material} />
      </ThemeProvider>
      <Text size="small" tone="muted">
        Glass turns solid under Reduce Transparency, Increase Contrast or High
        Text Contrast.
      </Text>
    </Section>
  );
}
GlassSection.displayName = "GlassSection";
