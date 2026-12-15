import type { Ref } from "react";
import { ScrollView, StyleSheet, View, type ViewProps } from "react-native";

import { GlassSurface } from "../../../primitives/glass-surface";
import { InteractivePressable } from "../../../primitives/interactive-pressable";
import type { MaterialProps } from "../../../primitives/material";
import {
  defaultLinkingService,
  type LinkingService,
} from "../../../primitives/platform-services";
import { isSingleSelected } from "../../../primitives/selection";
import { useTheme } from "../../../theme/theme-provider";
import { useSidebar } from "../../atoms/sidebar-provider/sidebar-provider";
import { Text } from "../../atoms/text/text";

/** One native sidebar destination. */
export type SidebarItem = {
  readonly disabled?: boolean;
  readonly href?: string;
  readonly id: string;
  readonly label: string;
};

/** One labeled native sidebar section. */
export type SidebarSection = {
  readonly id: string;
  readonly items: readonly SidebarItem[];
  readonly label?: string;
};

/** Props for native sidebar presentation. */
export type SidebarProps = MaterialProps &
  Omit<ViewProps, "children" | "ref"> & {
    readonly currentId?: string;
    readonly label?: string;
    readonly linking?: LinkingService;
    readonly onNavigate?: (item: SidebarItem) => void;
    readonly onOpenError?: (error: unknown, item: SidebarItem) => void;
    readonly ref?: Ref<View>;
    readonly sections: readonly SidebarSection[];
  };

const styles = StyleSheet.create({
  item: { justifyContent: "center" },
  root: { flex: 1 },
});

/**
 * Native sidebar driven by provider state and caller-owned navigation. The
 * sidebar `label` (or `accessibilityLabel`) is every item's hint, section
 * labels are headers, and item labels wrap instead of truncating.
 */
function Sidebar({
  accessibilityLabel,
  currentId,
  label = "Sidebar navigation",
  linking = defaultLinkingService,
  material,
  onNavigate,
  onOpenError,
  ref,
  sections,
  style,
  ...props
}: SidebarProps) {
  const theme = useTheme();
  const { open, presentation } = useSidebar();
  if (!open) return null;
  const compact = presentation === "compact";

  return (
    <GlassSurface
      {...props}
      accessibilityRole="none"
      hairlineEdges={["right"]}
      material={material}
      ref={ref}
      style={[
        styles.root,
        {
          borderRadius: 0,
          padding: compact ? theme.spacing[2] : theme.spacing[4],
          width: compact ? 72 : 256,
        },
        style,
      ]}
      variant="dense"
    >
      <ScrollView contentContainerStyle={{ gap: theme.spacing[4] }}>
        {/* react-doctor-disable-next-line react-doctor/rn-no-scrollview-mapped-list -- navigation links (tens, not data feeds) render inside the drawer or side panel's own layout; every link stays mounted so screen readers can reach it; switch to SectionList if a consumer needs hundreds */}
        {sections.map((section) => (
          <View key={section.id} style={{ gap: theme.spacing[1] }}>
            {!compact && section.label ? (
              <Text
                accessibilityRole="header"
                size="caption"
                tone="muted"
                weight="semibold"
              >
                {section.label}
              </Text>
            ) : null}
            {section.items.map((item) => {
              const current = isSingleSelected(
                currentId,
                item,
                (candidate) => candidate.id,
              );
              return (
                <InteractivePressable
                  accessibilityHint={accessibilityLabel ?? label}
                  accessibilityLabel={item.label}
                  accessibilityRole={item.href ? "link" : "button"}
                  accessibilityState={{
                    disabled: item.disabled,
                    selected: current,
                  }}
                  disabled={item.disabled}
                  key={item.id}
                  onPress={() => {
                    onNavigate?.(item);
                    if (item.href) {
                      void linking
                        .openUrl(item.href)
                        .then(undefined, (error: unknown) => {
                          onOpenError?.(error, item);
                        });
                    }
                  }}
                  selected={current}
                  style={[
                    styles.item,
                    {
                      alignItems: compact ? "center" : "flex-start",
                      backgroundColor: current
                        ? theme.colors.accent
                        : "transparent",
                      borderRadius: theme.radius.md,
                      paddingHorizontal: compact
                        ? theme.spacing[2]
                        : theme.spacing[3],
                    },
                  ]}
                >
                  <Text
                    numberOfLines={compact ? 1 : undefined}
                    size="small"
                    tone={current ? "default" : "muted"}
                    weight={current ? "medium" : "normal"}
                  >
                    {compact ? item.label.slice(0, 1) : item.label}
                  </Text>
                </InteractivePressable>
              );
            })}
          </View>
        ))}
      </ScrollView>
    </GlassSurface>
  );
}
Sidebar.displayName = "Sidebar";

export { Sidebar };
