import { useState } from "react";

import {
  Button,
  CompletionDialog,
  Dialog,
  Drawer,
  type DrawerDirection,
  KeyboardShortcutsHelp,
  type Material,
  Popover,
  Select,
  Sheet,
  Text,
  Tooltip,
  useTheme,
} from "@vllnt/ui-native";
import { View } from "react-native";

import { Row } from "./catalog-sections";
import { Stage } from "./glass-stages";

const DRAWER_DIRECTIONS = [
  "top",
  "right",
  "bottom",
  "left",
] as const satisfies readonly DrawerDirection[];
const SHORTCUTS = [{ description: "Save", id: "save", keys: ["Ctrl", "S"] }];
const GLASS_OPTIONS = [
  { id: "frosted", label: "Frosted" },
  { id: "clear", label: "Clear" },
];
const SELECT_LABELS = {
  close: "Close glass options",
  open: "Choose glass option",
  options: "Glass options",
  placeholder: "No glass option",
};

type OverlayProps = { readonly material: Material };

/** Props for {@link OpenButton}. */
type OpenButtonProps = {
  readonly name: string;
  readonly onOpenChange: (open: boolean) => void;
  readonly open: boolean;
};

/** Shows the overlay called `name`, or hides it while open. */
function OpenButton({ name, onOpenChange, open }: OpenButtonProps) {
  return (
    <Button
      onPress={() => {
        onOpenChange(!open);
      }}
      size="sm"
      variant="outline"
    >
      {`${open ? "Hide" : "Show"} ${name}`}
    </Button>
  );
}
OpenButton.displayName = "OpenButton";

function DialogToggle({ material }: OverlayProps) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <OpenButton name="dialog" onOpenChange={setOpen} open={open} />
      <Dialog
        closeLabel="Close glass dialog"
        material={material}
        onOpenChange={setOpen}
        open={open}
        title="Glass dialog"
      >
        <Text>The page stays visible behind this panel.</Text>
      </Dialog>
    </>
  );
}
DialogToggle.displayName = "DialogToggle";

function SheetToggle({ material }: OverlayProps) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <OpenButton name="sheet" onOpenChange={setOpen} open={open} />
      <Sheet
        closeLabel="Close glass sheet"
        material={material}
        onOpenChange={setOpen}
        open={open}
        title="Glass sheet"
      >
        <Text>An edge panel on glass.</Text>
      </Sheet>
    </>
  );
}
SheetToggle.displayName = "SheetToggle";

function DrawerToggle({
  direction,
  material,
}: OverlayProps & { readonly direction: DrawerDirection }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <OpenButton name="drawer" onOpenChange={setOpen} open={open} />
      <Drawer
        closeLabel="Close glass drawer"
        direction={direction}
        material={material}
        onOpenChange={setOpen}
        open={open}
        title="Glass drawer"
      >
        <Text>{`Opens from the ${direction}.`}</Text>
      </Drawer>
    </>
  );
}
DrawerToggle.displayName = "DrawerToggle";

function PopoverToggle({ material }: OverlayProps) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <OpenButton name="popover" onOpenChange={setOpen} open={open} />
      <Popover
        cancelLabel="Close glass popover"
        label="Glass popover"
        material={material}
        onOpenChange={setOpen}
        open={open}
      >
        <Text>A floating panel on glass.</Text>
      </Popover>
    </>
  );
}
PopoverToggle.displayName = "PopoverToggle";

function ShortcutsToggle({ material }: OverlayProps) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <OpenButton name="shortcuts" onOpenChange={setOpen} open={open} />
      <KeyboardShortcutsHelp
        labels={{
          close: "Close glass shortcuts",
          hardwareKeyboardGuidance: "Connect a keyboard to use these keys.",
          title: "Glass shortcuts",
        }}
        material={material}
        onOpenChange={setOpen}
        open={open}
        shortcuts={SHORTCUTS}
      />
    </>
  );
}
ShortcutsToggle.displayName = "ShortcutsToggle";

function CompletionToggle({ material }: OverlayProps) {
  const [open, setOpen] = useState(false);
  const close = () => {
    setOpen(false);
  };
  return (
    <>
      <OpenButton name="completion" onOpenChange={setOpen} open={open} />
      <CompletionDialog
        cancelLabel="Not yet"
        closeLabel="Close glass completion"
        confirmLabel="Finish"
        description="Everything is saved."
        material={material}
        onCancel={close}
        onConfirm={close}
        onOpenChange={setOpen}
        open={open}
        title="Glass completion"
      />
    </>
  );
}
CompletionToggle.displayName = "CompletionToggle";

function HelpTooltip({ material }: OverlayProps) {
  return (
    <Tooltip
      closeLabel="Close glass help"
      helpHint="Opens a hint on glass"
      label="Glass help"
      material={material}
      trigger={<Text>Glass help</Text>}
      triggerLabel="Show glass help"
    >
      <Text>Glass help body</Text>
    </Tooltip>
  );
}
HelpTooltip.displayName = "HelpTooltip";

function OptionSelect({ material }: OverlayProps) {
  const [open, setOpen] = useState(false);
  return (
    <Select
      labels={SELECT_LABELS}
      material={material}
      onOpenChange={setOpen}
      open={open}
      options={GLASS_OPTIONS}
      selection={{ defaultValue: undefined, mode: "uncontrolled" }}
    />
  );
}
OptionSelect.displayName = "OptionSelect";

/**
 * Buttons that open every glass overlay: Dialog, Sheet, Drawer, Popover,
 * KeyboardShortcutsHelp, CompletionDialog, Tooltip and Select. The drawer
 * buttons pick the edge it opens from, so a device pass can check all four.
 */
export function GlassOverlays({ material }: OverlayProps) {
  const theme = useTheme();
  const [direction, setDirection] = useState<DrawerDirection>("bottom");
  return (
    <Stage minHeight={220} name="Overlays">
      <View style={{ gap: theme.spacing[3] }}>
        <Row>
          <DialogToggle material={material} />
          <SheetToggle material={material} />
          <DrawerToggle direction={direction} material={material} />
          <PopoverToggle material={material} />
          <ShortcutsToggle material={material} />
          <CompletionToggle material={material} />
        </Row>
        <Row>
          {DRAWER_DIRECTIONS.map((value) => (
            <Button
              accessibilityState={{ selected: value === direction }}
              key={value}
              onPress={() => {
                setDirection(value);
              }}
              size="sm"
              variant={value === direction ? "default" : "outline"}
            >
              {`Drawer from ${value}`}
            </Button>
          ))}
        </Row>
        <Row>
          <HelpTooltip material={material} />
          <OptionSelect material={material} />
        </Row>
      </View>
    </Stage>
  );
}
GlassOverlays.displayName = "GlassOverlays";
