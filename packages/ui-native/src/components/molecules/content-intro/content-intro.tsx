import type { ReactNode, Ref } from "react";
import {
  StyleSheet,
  Text as NativeText,
  View,
  type ViewProps,
} from "react-native";

import { GlassSurface } from "../../../primitives/glass-surface";
import { InteractivePressable } from "../../../primitives/interactive-pressable";
import type { MaterialProps } from "../../../primitives/material";
import { typeStyle } from "../../../primitives/type-style";
import { useFontScaledSize } from "../../../primitives/use-font-scaled-size";
import { useTheme } from "../../../theme/theme-provider";
import { Button } from "../../atoms/button/button";
import { Heading } from "../../atoms/heading/heading";
import { Text } from "../../atoms/text/text";

/** A navigable section shown by ContentIntro. */
export type ContentIntroSection = {
  readonly id: string;
  readonly title: string;
};

/** Localizable labels for ContentIntro. */
export type ContentIntroLabels = {
  /** Spoken value of a completed section row. Defaults to "completed". */
  readonly completedSection?: string;
  readonly continueLabel?: string;
  readonly startLabel?: string;
  readonly tableOfContentsLabel?: string;
};

/** Props for the native tutorial introduction. */
export type ContentIntroProps = MaterialProps &
  Omit<ViewProps, "children"> & {
    readonly additionalContent?: ReactNode;
    readonly completedSections: ReadonlySet<string>;
    readonly estimatedTime: string;
    readonly isLoading?: boolean;
    readonly labels?: ContentIntroLabels;
    readonly onGoToSection: (index: number) => void;
    readonly onStart: () => void;
    readonly ref?: Ref<View>;
    readonly renderIntroContent: () => ReactNode;
    readonly sections: readonly ContentIntroSection[];
    readonly title: string;
  };

const defaultLabels: Required<ContentIntroLabels> = {
  completedSection: "completed",
  continueLabel: "Continue Tutorial",
  startLabel: "Start Tutorial",
  tableOfContentsLabel: "Table of Contents",
};

const styles = StyleSheet.create({
  completedTitle: { textDecorationLine: "line-through" },
  marker: { alignItems: "center", justifyContent: "center" },
  root: { width: "100%" },
  sectionButton: { alignItems: "center", flexDirection: "row" },
});

type SectionListProps = {
  readonly completedLabel: string;
  readonly completedSections: ReadonlySet<string>;
  readonly isLoading: boolean;
  readonly label: string;
  readonly onGoToSection: (index: number) => void;
  readonly sections: readonly ContentIntroSection[];
};

function SectionMarker({
  completed,
  index,
}: {
  readonly completed: boolean;
  readonly index: number;
}) {
  const theme = useTheme();
  const size = useFontScaledSize(theme.spacing[6]);
  return (
    <View
      style={[
        styles.marker,
        {
          backgroundColor: completed
            ? theme.colors.primary
            : theme.colors.muted,
          borderRadius: theme.radius.full,
          height: size,
          width: size,
        },
      ]}
    >
      <NativeText
        style={typeStyle(theme, "caption", {
          color: completed ? "primaryForeground" : "foreground",
          fontWeight: theme.typography.fontWeight.label,
        })}
      >
        {completed ? "✓" : index + 1}
      </NativeText>
    </View>
  );
}
SectionMarker.displayName = "SectionMarker";

function ContentIntroSectionRow({
  busy,
  completed,
  completedLabel,
  index,
  onPress,
  section,
}: {
  readonly busy: boolean;
  readonly completed: boolean;
  readonly completedLabel: string;
  readonly index: number;
  readonly onPress: () => void;
  readonly section: ContentIntroSection;
}) {
  const theme = useTheme();
  return (
    <InteractivePressable
      accessibilityLabel={section.title}
      accessibilityRole="button"
      accessibilityState={{ busy }}
      accessibilityValue={completed ? { text: completedLabel } : undefined}
      onPress={onPress}
      style={[
        styles.sectionButton,
        {
          backgroundColor: theme.colors.background,
          borderRadius: theme.radius.md,
          gap: theme.spacing[3],
          paddingHorizontal: theme.spacing[2],
        },
      ]}
    >
      <SectionMarker completed={completed} index={index} />
      <NativeText
        style={[
          ...typeStyle(
            theme,
            "bodySmall",
            completed ? "mutedForeground" : "foreground",
          ),
          completed ? styles.completedTitle : undefined,
        ]}
      >
        {section.title}
      </NativeText>
    </InteractivePressable>
  );
}
ContentIntroSectionRow.displayName = "ContentIntroSectionRow";

function ContentIntroSections({
  completedLabel,
  completedSections,
  isLoading,
  label,
  onGoToSection,
  sections,
}: SectionListProps) {
  const theme = useTheme();
  return (
    <View
      style={{
        borderTopColor: theme.colors.border,
        borderTopWidth: 1,
        gap: theme.spacing[2],
        paddingTop: theme.spacing[6],
      }}
    >
      <Heading level={3} size={6}>
        {label}
      </Heading>
      {sections.map((section, index) => (
        <ContentIntroSectionRow
          busy={isLoading}
          completed={!isLoading && completedSections.has(section.id)}
          completedLabel={completedLabel}
          index={index}
          key={section.id}
          onPress={() => {
            onGoToSection(index);
          }}
          section={section}
        />
      ))}
    </View>
  );
}
ContentIntroSections.displayName = "ContentIntroSections";

type IntroFooterProps = MaterialProps & {
  readonly completedCount: number;
  readonly estimatedTime: string;
  readonly labels: Required<ContentIntroLabels>;
  readonly onStart: () => void;
  readonly sectionCount: number;
};

function ContentIntroFooter({
  completedCount,
  estimatedTime,
  labels,
  material,
  onStart,
  sectionCount,
}: IntroFooterProps) {
  const theme = useTheme();
  const hasProgress = completedCount > 0;
  return (
    <GlassSurface
      hairlineEdges={["top"]}
      material={material}
      style={{
        borderRadius: 0,
        gap: theme.spacing[3],
        padding: theme.spacing[4],
      }}
      variant="dense"
    >
      <Text size="small" tone="muted">
        {hasProgress
          ? `${completedCount}/${sectionCount} completed`
          : `${sectionCount} sections · ${estimatedTime}`}
      </Text>
      <Button onPress={onStart} size="lg">
        {hasProgress ? labels.continueLabel : labels.startLabel}
      </Button>
    </GlassSurface>
  );
}
ContentIntroFooter.displayName = "ContentIntroFooter";

/** Native tutorial introduction with an accessible section index. */
function ContentIntro({
  additionalContent,
  completedSections,
  estimatedTime,
  isLoading = false,
  labels,
  material,
  onGoToSection,
  onStart,
  ref,
  renderIntroContent,
  sections,
  style,
  title,
  ...props
}: ContentIntroProps) {
  const theme = useTheme();
  const resolvedLabels: Required<ContentIntroLabels> = {
    completedSection:
      labels?.completedSection ?? defaultLabels.completedSection,
    continueLabel: labels?.continueLabel ?? defaultLabels.continueLabel,
    startLabel: labels?.startLabel ?? defaultLabels.startLabel,
    tableOfContentsLabel:
      labels?.tableOfContentsLabel ?? defaultLabels.tableOfContentsLabel,
  };
  const completedCount = isLoading
    ? 0
    : sections.reduce(
        (count, section) => count + (completedSections.has(section.id) ? 1 : 0),
        0,
      );

  return (
    <View
      {...props}
      ref={ref}
      style={[styles.root, { gap: theme.spacing[6] }, style]}
    >
      <View style={{ gap: theme.spacing[4] }}>
        <Heading level={2} size={4}>
          {title}
        </Heading>
        {renderIntroContent()}
      </View>
      <ContentIntroSections
        completedLabel={resolvedLabels.completedSection}
        completedSections={completedSections}
        isLoading={isLoading}
        label={resolvedLabels.tableOfContentsLabel}
        onGoToSection={onGoToSection}
        sections={sections}
      />
      {additionalContent}
      <ContentIntroFooter
        completedCount={completedCount}
        estimatedTime={estimatedTime}
        labels={resolvedLabels}
        material={material}
        onStart={onStart}
        sectionCount={sections.length}
      />
    </View>
  );
}
ContentIntro.displayName = "ContentIntro";

export { ContentIntro };
