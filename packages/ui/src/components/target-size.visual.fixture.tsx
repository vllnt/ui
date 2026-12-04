import { Button } from "./atoms/button/button";
import { ButtonGroup } from "./atoms/button-group/button-group";
import { Checkbox } from "./atoms/checkbox/checkbox";
import { RadioGroup, RadioGroupItem } from "./atoms/radio-group/radio-group";
import { Rating } from "./atoms/rating/rating";
import { Slider } from "./atoms/slider/slider";
import { Switch } from "./atoms/switch/switch";
import { Toggle } from "./atoms/toggle/toggle";
import { Toolbar } from "./atoms/toolbar/toolbar";
import { Calendar } from "./molecules/calendar/calendar";
import {
  ToggleGroup,
  ToggleGroupItem,
} from "./molecules/toggle-group/toggle-group";

const CHOICES = ["Daily", "Weekly", "Monthly"] as const;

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
      <div className="grid gap-2">
        {CHOICES.map((choice) => (
          <div className="flex items-center gap-2" key={choice}>
            <Checkbox id={`check-${choice}`} />
            <label className="text-sm" htmlFor={`check-${choice}`}>
              <a href={`#${choice}`}>{choice}</a> digest
            </label>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Every interactive atom that grows its hit area with the input mode, each in
 * a cell far enough from the others that a 60 px hit area cannot reach a
 * neighbour, plus static content and a gap whose sizes must not change, and
 * the dense layouts below them. The planted control has no hit area of its
 * own, so the check must fail it.
 */
export function TargetSizePreview() {
  return (
    <div className="flex flex-col gap-20 p-20" data-testid="preview">
      <div className="grid grid-cols-4 place-items-start gap-20">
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
        <p className="text-sm" data-testid="static">
          Static text keeps its size.
        </p>
        <div className="flex gap-2" data-testid="gap">
          <Button size="sm">One</Button>
          <Button size="sm">Two</Button>
        </div>
      </div>
      <DensePreview />
    </div>
  );
}
