import { type ReactNode, useState } from "react";

import { Button } from "./atoms/button/button";
import { ButtonGroup } from "./atoms/button-group/button-group";
import { Checkbox } from "./atoms/checkbox/checkbox";
import { DateField } from "./atoms/date-field/date-field";
import { FloatingActionButton } from "./atoms/floating-action-button/floating-action-button";
import { Input } from "./atoms/input/input";
import { Label } from "./atoms/label/label";
import { Link } from "./atoms/link/link";
import { MagneticButton } from "./atoms/magnetic-button/magnetic-button";
import { NativeSelect } from "./atoms/native-select/native-select";
import { PasswordInput } from "./atoms/password-input/password-input";
import { RadioGroup, RadioGroupItem } from "./atoms/radio-group/radio-group";
import { Rating } from "./atoms/rating/rating";
import { SearchField } from "./atoms/search-field/search-field";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "./atoms/segmented-control/segmented-control";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "./atoms/select/select";
import { ShimmerButton } from "./atoms/shimmer-button/shimmer-button";
import { ShinyButton } from "./atoms/shiny-button/shiny-button";
import { Slider } from "./atoms/slider/slider";
import { Switch } from "./atoms/switch/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./atoms/tabs/tabs";
import { TagGroup, TagGroupItem } from "./atoms/tag-group/tag-group";
import { Textarea } from "./atoms/textarea/textarea";
import { TimeField } from "./atoms/time-field/time-field";
import { Toast, ToastAction } from "./atoms/toast/toast";
import { Toggle } from "./atoms/toggle/toggle";
import { Toolbar } from "./atoms/toolbar/toolbar";
import { Calendar } from "./molecules/calendar/calendar";
import {
  CheckboxGroup,
  CheckboxGroupItem,
} from "./molecules/checkbox-group/checkbox-group";
import { NumberInput } from "./molecules/number-input/number-input";
import { ThemeBar } from "./molecules/theme-bar/theme-bar";
import {
  ToggleGroup,
  ToggleGroupItem,
} from "./molecules/toggle-group/toggle-group";
import { ZoomHUD } from "./molecules/zoom-hud/zoom-hud";

const TAGS = ["React", "Vue", "Svelte", "Solid", "Qwik"] as const;

function TagsPreview() {
  return (
    <div className="w-48">
      <TagGroup label="Topics" selectionMode="multiple">
        {TAGS.map((tag) => (
          <TagGroupItem key={tag} onRemove={keepTag} value={tag}>
            {tag}
          </TagGroupItem>
        ))}
      </TagGroup>
    </div>
  );
}

/** The fixture measures sizes, so a remove press keeps the tag. */
function keepTag(): void {
  /* Nothing to remove. */
}

function keepPage(): void {
  /* No navigation needed. */
}

const TABS = ["All", "Open", "Closed"] as const;

const PERIODS = ["Day", "Week", "Month"] as const;

/**
 * Controls that grow their visible box with the input mode instead of an
 * invisible one: text fields (an `<input>` or `<select>` cannot draw
 * `::after`), the Select trigger beside them, and rows of tabs and segments
 * that sit edge to edge, also inside ThemeBar. They come last, so nothing measured moves when they
 * grow.
 */
function GrowingPreview() {
  return (
    <div className="flex flex-wrap items-start gap-20">
      <Input aria-label="Text field" className="w-40" />
      <NativeSelect aria-label="Native select" rootClassName="w-40">
        <option>One</option>
        <option>Two</option>
      </NativeSelect>
      <div className="w-40">
        <Select defaultValue="one">
          <SelectTrigger aria-label="Select">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="one">One</SelectItem>
            <SelectItem value="two">Two</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <Tabs defaultValue="All">
        <TabsList aria-label="Filter">
          {TABS.map((tab) => (
            <TabsTrigger key={tab} value={tab}>
              {tab}
            </TabsTrigger>
          ))}
        </TabsList>
        {TABS.map((tab) => (
          <TabsContent key={tab} value={tab}>
            {tab} items
          </TabsContent>
        ))}
      </Tabs>
      <SegmentedControl aria-label="Period" defaultValue="Day" fit size="sm">
        {PERIODS.map((period) => (
          <SegmentedControlItem key={period} value={period}>
            {period}
          </SegmentedControlItem>
        ))}
      </SegmentedControl>
      <div className="w-96">
        <ThemeBar
          label="Theme"
          options={{ dark: "Dark", light: "Light", system: "System" }}
        />
      </div>
      <div className="w-52">
        <SearchField aria-label="Search" defaultValue="query" />
      </div>
      <div className="w-40">
        <PasswordInput aria-label="Password" />
      </div>
      <div className="w-40">
        <DateField aria-label="Date" />
      </div>
      <div className="w-40">
        <TimeField aria-label="Time" />
      </div>
      <Link href="#docs" size="lg">
        Docs
      </Link>
    </div>
  );
}

/**
 * Controls packed closer than a touch target: a month of days, a toggle
 * group, a toolbar of 32 px icon buttons and a button group. A grown hit
 * area here would take presses from the neighbour.
 */
function DensePreview() {
  return (
    <div className="flex flex-wrap items-start gap-20">
      <Calendar defaultMonth={new Date(2026, 0, 1)} mode="single" />
      <div className="flex flex-col items-start gap-10">
        <ToggleGroup aria-label="Format" size="sm" type="multiple">
          {["B", "I", "U"].map((mark) => (
            <ToggleGroupItem aria-label={mark} key={mark} value={mark}>
              {mark}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <Toolbar aria-label="Edit">
          {["Cut", "Copy", "Paste"].map((action) => (
            <Button
              aria-label={action}
              className="size-8"
              data-toolbar-item
              key={action}
              size="icon"
              variant="ghost"
            >
              {action[0]}
            </Button>
          ))}
        </Toolbar>
        <ButtonGroup>
          {["Prev", "Today", "Next"].map((step) => (
            <Button key={step} variant="outline">
              {step}
            </Button>
          ))}
        </ButtonGroup>
      </div>
    </div>
  );
}

/**
 * Every interactive atom that grows its hit area with the input mode, each in
 * a cell far enough from the others that a 60 px hit area cannot reach a
 * neighbour, plus static content and a gap whose sizes must not change, and
 * the dense layouts and the controls that grow their visible box below
 * them. The planted control has no hit area of its own, so the check must
 * fail it.
 */
export function TargetSizePreview() {
  return (
    <div className="flex flex-col gap-20 p-20" data-testid="preview">
      <div
        className="grid grid-cols-4 place-items-start gap-20"
        data-testid="controls-grid"
      >
        <Switch aria-label="Switch" />
        <div className="w-40">
          <Slider aria-label="Slider" defaultValue={[50]} />
        </div>
        <Rating label="Stars" />
        <Button size="sm">Small</Button>
        <Button aria-label="Icon" size="icon">
          +
        </Button>
        <Button size="lg">Large</Button>
        <Toggle aria-label="Toggle" size="sm">
          B
        </Toggle>
        <button
          aria-label="Planted"
          className="size-4 border"
          data-testid="planted"
          type="button"
        />
        <Link href="#standalone">Standalone link</Link>
        <Link href="#small" size="sm">
          Small standalone link
        </Link>
        <Toast>
          <span>Saved</span>
          <ToastAction>Undo</ToastAction>
        </Toast>
        <Textarea aria-label="Notes" className="w-40" />
        <TagsPreview />
        <p className="text-sm" data-testid="static">
          Static text keeps its size.
        </p>
        <div className="flex gap-2" data-testid="gap">
          <Button size="sm">One</Button>
          <Button size="sm">Two</Button>
        </div>
      </div>
      <FloatingActionButton aria-label="Floating action" onClick={keepPage}>
        +
      </FloatingActionButton>
      <DensePreview />
      <GrowingPreview />
    </div>
  );
}

export function WrappedActionsPreview() {
  return (
    <div className="p-20">
      <div className="flex w-36 flex-wrap gap-1" data-hit-row="">
        <Link className="w-full" href="#earlier" size="lg">
          Earlier action
        </Link>
        <Button className="w-full">Later action</Button>
      </div>
    </div>
  );
}

type ChoiceKind = "checkbox" | "radio";
type ChoiceLayout =
  | "button-first"
  | "button-last"
  | "horizontal"
  | "nested-first"
  | "nested-last"
  | "vertical";

function Choice({ kind, name }: { kind: ChoiceKind; name: string }) {
  if (kind === "checkbox") {
    return <CheckboxGroupItem value={name}>{name}</CheckboxGroupItem>;
  }

  return (
    <div className="flex items-center gap-2">
      <RadioGroupItem id={name} value={name} />
      <Label htmlFor={name}>{name}</Label>
    </div>
  );
}

function ChoiceGroup({
  children,
  kind,
  orientation = "vertical",
  tight,
}: {
  children: ReactNode;
  kind: ChoiceKind;
  orientation?: "horizontal" | "vertical";
  tight: boolean;
}) {
  const gap = tight ? "gap-0" : "gap-2";
  if (kind === "checkbox") {
    return (
      <CheckboxGroup className={gap} orientation={orientation}>
        {children}
      </CheckboxGroup>
    );
  }

  return (
    <RadioGroup
      aria-label="Choice group"
      className={orientation === "horizontal" ? `flex ${gap}` : gap}
      data-testid="choice-group"
      orientation={orientation}
    >
      {children}
    </RadioGroup>
  );
}

export function GroupedChoicesPreview({
  kind,
  layout,
  tight = true,
}: {
  kind: ChoiceKind;
  layout: ChoiceLayout;
  tight?: boolean;
}) {
  const [pressed, setPressed] = useState(false);
  const first = <Choice kind={kind} name="First" />;
  const second = <Choice kind={kind} name="Second" />;

  if (layout === "horizontal" || layout === "vertical") {
    return (
      <div className="p-12">
        <ChoiceGroup kind={kind} orientation={layout} tight={tight}>
          {first}
          {second}
        </ChoiceGroup>
      </div>
    );
  }

  if (layout === "nested-first" || layout === "nested-last") {
    const inner = (
      <ChoiceGroup kind={kind} tight={tight}>
        {second}
      </ChoiceGroup>
    );
    return (
      <div className="p-12">
        <ChoiceGroup kind={kind} tight={tight}>
          <div className={tight ? "grid" : "grid gap-1"}>
            {layout === "nested-first" ? inner : first}
            {layout === "nested-first" ? first : inner}
          </div>
        </ChoiceGroup>
      </div>
    );
  }

  const button = (
    <Button
      aria-label="Action"
      aria-pressed={pressed}
      className="size-8"
      onClick={() => {
        setPressed((value) => !value);
      }}
      size="icon"
    >
      +
    </Button>
  );
  const group = (
    <ChoiceGroup kind={kind} tight={tight}>
      {first}
    </ChoiceGroup>
  );
  return (
    <div className="flex items-center p-12">
      {layout === "button-first" ? button : group}
      {layout === "button-first" ? group : button}
    </div>
  );
}

export function StandaloneCheckboxPreview() {
  return (
    <div className="flex items-center gap-2 p-12">
      <Checkbox id="standalone-choice" />
      <Label htmlFor="standalone-choice">Standalone</Label>
    </div>
  );
}

const choiceActions = {
  button: Button,
  magnetic: MagneticButton,
  shimmer: ShimmerButton,
  shiny: ShinyButton,
  wrapped: Button,
};

type ChoiceBesideButtonProps = {
  actionBorder?: boolean;
  actionKind?: keyof typeof choiceActions;
  choiceWrapper?: "isolated wrapper" | "nested hit row";
  fractional?: boolean;
  hiddenSeparator?: boolean;
  kind: ChoiceKind;
  labelSide: "left" | "right";
};

export function ChoiceBesideButtonPreview({
  actionBorder,
  actionKind = "button",
  choiceWrapper,
  fractional = true,
  hiddenSeparator = false,
  kind,
  labelSide,
}: ChoiceBesideButtonProps) {
  const [pressed, setPressed] = useState(false);
  const label = (
    <Label className="w-16" htmlFor="edge-choice">
      Choice
    </Label>
  );
  const Action = choiceActions[actionKind];
  const button = (
    <Action
      aria-label="Action"
      aria-pressed={pressed}
      className="size-8 p-0"
      onClick={() => {
        setPressed((value) => !value);
      }}
      style={actionBorder ? { border: "4px solid" } : undefined}
    >
      +
    </Action>
  );
  const action = actionKind === "wrapped" ? <span>{button}</span> : button;
  const choice =
    kind === "checkbox" ? (
      <Checkbox id="edge-choice" />
    ) : (
      <RadioGroupItem id="edge-choice" value="choice" />
    );
  const hitRow = choiceWrapper === "nested hit row";
  const rowClass = fractional
    ? "p-12 pl-[calc(3rem+0.5px)] [&>div]:items-center"
    : "p-12 [&>div]:items-center";
  const effectHasHiddenField =
    labelSide === "right" &&
    (actionKind === "shimmer" || actionKind === "shiny");

  return (
    <div className={rowClass} data-hit-row={hitRow ? "" : undefined}>
      <ChoiceGroup kind={kind} orientation="horizontal" tight>
        {labelSide === "left" ? label : action}
        {/* The hidden field separates DOM siblings without adding a visual gap. */}
        {hiddenSeparator || effectHasHiddenField ? (
          <input name="context" type="hidden" value="choice-action" />
        ) : null}
        {choiceWrapper ? (
          <div
            className="flex"
            data-hit-row={hitRow ? "" : undefined}
            style={hitRow ? undefined : { isolation: "isolate" }}
          >
            {choice}
          </div>
        ) : (
          choice
        )}
        {labelSide === "left" ? action : label}
      </ChoiceGroup>
    </div>
  );
}

export function OverlappingButtonsPreview({
  layout,
}: {
  layout:
    | "adjacent choice"
    | "hit row"
    | "separate overlay section"
    | "unrelated choice section"
    | "wrapped action";
}) {
  const [pressed, setPressed] = useState<"background" | "foreground" | null>(
    null,
  );
  const choice = (
    <div>
      <Checkbox aria-label="Choice" />
    </div>
  );
  const action = (
    <Button
      aria-label="Background"
      aria-pressed={pressed === "background"}
      onClick={() => {
        setPressed("background");
      }}
      size="icon"
    >
      +
    </Button>
  );
  const foreground = (
    <button
      aria-label="Foreground"
      aria-pressed={pressed === "foreground"}
      className="absolute inset-y-0 left-0 bg-background"
      onClick={() => {
        setPressed("foreground");
      }}
      style={{ width: "2.5rem" }}
      type="button"
    >
      Top
    </button>
  );
  const adjacentChoice = layout !== "unrelated choice section";
  const separateOverlay = layout === "separate overlay section";

  return (
    <div className="p-12">
      {!adjacentChoice && <section>{choice}</section>}
      <div className="relative w-fit">
        <section
          className="relative flex"
          data-hit-row={layout === "hit row" ? "" : undefined}
        >
          {layout === "wrapped action" ? <span>{action}</span> : action}
          {adjacentChoice ? choice : null}
          {!separateOverlay && foreground}
        </section>
        {separateOverlay ? (
          <section className="absolute inset-0">{foreground}</section>
        ) : null}
      </div>
    </div>
  );
}

export function HitRowCascadePreview() {
  return (
    <div>
      <div className="isolation-auto" data-hit-row="">
        <Button className="after:z-10">Utility override</Button>
      </div>
      <div className="consumer-row" data-hit-row="">
        <Button className="consumer-hit">Authored override</Button>
      </div>
      <div data-hit-row="">
        <Button>Library hit area</Button>
        <span className="relative after:absolute after:size-full after:z-10">
          Consumer decoration
        </span>
      </div>
      <div>
        <Button>Unmarked row</Button>
      </div>
    </div>
  );
}

export function AdjacentCompositeControlsPreview() {
  const [zoom, setZoom] = useState(1);

  return (
    <div className="flex flex-col items-start gap-12 p-12">
      <NumberInput aria-label="Quantity" defaultValue={3} />
      <ZoomHUD
        onReset={() => {
          setZoom(1);
        }}
        onZoomIn={() => {
          setZoom((value) => value + 0.25);
        }}
        onZoomOut={() => {
          setZoom((value) => value - 0.25);
        }}
        zoom={zoom}
      />
    </div>
  );
}

export function FloatingActionWithFooterPreview() {
  return (
    <div className="flex h-dvh flex-col">
      <main className="flex-1">
        <Button>Page action</Button>
        <div>
          <FloatingActionButton aria-label="Floating action" onClick={keepPage}>
            +
          </FloatingActionButton>
        </div>
      </main>
      <footer className="relative z-10 h-20 bg-background">Footer</footer>
    </div>
  );
}
