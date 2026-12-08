import { Button } from "./atoms/button/button";
import { ButtonGroup } from "./atoms/button-group/button-group";
import { Checkbox } from "./atoms/checkbox/checkbox";
import { DateField } from "./atoms/date-field/date-field";
import { FloatingActionButton } from "./atoms/floating-action-button/floating-action-button";
import { Input } from "./atoms/input/input";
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
import { ThemeBar } from "./molecules/theme-bar/theme-bar";
import {
  ToggleGroup,
  ToggleGroupItem,
} from "./molecules/toggle-group/toggle-group";

const CHOICES = ["Daily", "Weekly", "Monthly"] as const;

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
 * group, a toolbar of 32 px icon buttons, a button group, and radio and
 * checkbox lists whose labels hold a link. A grown hit area here would take
 * presses from the neighbour.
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
      <RadioGroup aria-label="Frequency" defaultValue="Daily">
        {CHOICES.map((choice) => (
          <div className="flex items-center gap-2" key={choice}>
            <RadioGroupItem id={`radio-${choice}`} value={choice} />
            <label className="text-sm" htmlFor={`radio-${choice}`}>
              {choice}
            </label>
          </div>
        ))}
      </RadioGroup>
      <CheckboxGroup orientation="vertical">
        {CHOICES.map((choice) => (
          <CheckboxGroupItem key={choice} value={choice}>
            <Link href={`#${choice}`}>{choice}</Link> digest
          </CheckboxGroupItem>
        ))}
      </CheckboxGroup>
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
        <Checkbox aria-label="Checkbox" />
        <RadioGroup aria-label="Radios">
          <RadioGroupItem aria-label="Radio" value="a" />
        </RadioGroup>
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
      <div
        className="grid grid-cols-4 place-items-start gap-20"
        data-testid="action-grid"
      >
        <MagneticButton className="rounded-md px-4 py-2 text-sm">
          Magnetic action
        </MagneticButton>
        <ShimmerButton>Shimmer action</ShimmerButton>
        <ShinyButton>Shiny action</ShinyButton>
        <p className="text-sm" data-testid="action-static">
          Action description.
        </p>
      </div>
      <FloatingActionButton aria-label="Floating action" onClick={keepPage}>
        +
      </FloatingActionButton>
      <DensePreview />
      <GrowingPreview />
    </div>
  );
}

export function AdjacentActionsPreview() {
  return (
    <div className="bg-background p-20">
      <div className="flex w-40 flex-col" data-hit-row="">
        <Link href="#adjacent" size="lg">
          Adjacent link
        </Link>
        <ShinyButton>Below link</ShinyButton>
      </div>
      <div className="mt-20 flex w-40 flex-wrap gap-1" data-hit-row="">
        <ShimmerButton>First action</ShimmerButton>
        <ShinyButton>Second action</ShinyButton>
      </div>
    </div>
  );
}

export function ConstrainedActionsPreview() {
  return (
    <div className="flex gap-20 p-20">
      <ShimmerButton className="w-16">ShimmerLabelWithoutBreaks</ShimmerButton>
      <ShinyButton className="w-16">ShinyLabelWithoutBreaks</ShinyButton>
    </div>
  );
}

export function MagneticRowPreview() {
  return (
    <div className="p-20">
      <div className="flex w-36 flex-wrap gap-1" data-hit-row="">
        <Link href="#earlier" size="lg">
          Earlier action
        </Link>
        <MagneticButton className="rounded-md px-4 py-2 text-sm">
          Magnetic
        </MagneticButton>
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
