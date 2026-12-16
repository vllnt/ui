import { Button } from "@vllnt/ui-native";

import { Row } from "./catalog-sections";

/** One button in a row of exclusive choices. */
export type ChoiceOption<Value> = {
  readonly label: string;
  readonly value: Value;
};

/** Props for {@link Choice}. */
type ChoiceProps<Value extends boolean | string> = {
  readonly onChange: (value: Value) => void;
  readonly options: readonly ChoiceOption<Value>[];
  readonly value: Value;
};

/** A row of buttons where the one matching `value` shows as selected. */
export function Choice<Value extends boolean | string>({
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
