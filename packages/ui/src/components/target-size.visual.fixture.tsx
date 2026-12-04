import { Button } from "./atoms/button/button";
import { Checkbox } from "./atoms/checkbox/checkbox";
import { RadioGroup, RadioGroupItem } from "./atoms/radio-group/radio-group";
import { Rating } from "./atoms/rating/rating";
import { Slider } from "./atoms/slider/slider";
import { Switch } from "./atoms/switch/switch";
import { Toggle } from "./atoms/toggle/toggle";

/**
 * Every interactive atom that grows its hit area with the input mode, each in
 * a cell far enough from the others that a 60 px hit area cannot reach a
 * neighbour, plus static content and a gap whose sizes must not change. The
 * planted control has no hit area of its own, so the check must fail it.
 */
export function TargetSizePreview() {
  return (
    <div className="grid grid-cols-4 place-items-start gap-20 p-20">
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
  );
}
