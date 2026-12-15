import { readFileSync } from "node:fs";

import Ajv2020, { type SchemaObject } from "ajv/dist/2020.js";

import {
  componentContracts,
  contractPropertyTypes,
  type InputIntentName,
  validateComponentContracts,
} from "./index";
import { inputIntents } from "./intents";

const readJson = (name: string): unknown =>
  JSON.parse(readFileSync(new URL(`../${name}`, import.meta.url), "utf8"));

const isSchemaObject = (value: unknown): value is SchemaObject =>
  typeof value === "object" &&
  value !== null &&
  "$schema" in value &&
  typeof value.$schema === "string";

const schema = readJson("component-contracts.schema.json");
if (!isSchemaObject(schema)) {
  throw new TypeError("component-contracts.schema.json is not a JSON Schema.");
}
const matchesSchema = new Ajv2020({ allErrors: true }).compile(schema);

/** The JSON Schema verdict, on the value as JSON would carry it (no `undefined`). */
const schemaAccepts = (value: unknown): boolean =>
  matchesSchema(JSON.parse(JSON.stringify(value)));

const validButton = {
  description: "Triggers an action.",
  name: "Button",
  platforms: {
    native: {},
    web: {
      props: {
        size: {
          default: "md",
          description: "Size.",
          type: "enum",
          values: ["md", "lg"],
        },
      },
    },
  },
  props: {
    size: { default: "md", description: "Size.", type: "enum", values: ["md"] },
  },
};

const withButton = (button: unknown): unknown => ({
  components: { button },
  version: "1.0.0",
});

const withIntents = (intents: unknown): unknown =>
  withButton({ ...validButton, intents });

const webSize = (size: unknown): unknown =>
  withButton({ ...validButton, platforms: { web: { props: { size } } } });

/**
 * Rules the JSON Schema cannot express, because they compare two values:
 * an enum default must be one of its values, and a platform prop that
 * restates a shared prop keeps its type, every shared value and its default.
 */
type Verdict = "both reject" | "validator only";

const rejections: readonly [string, unknown, string, Verdict][] = [
  [
    "a missing field",
    withButton({ ...validButton, name: undefined }),
    "components.button.name must be text that is not blank.",
    "both reject",
  ],
  [
    "a blank name",
    withButton({ ...validButton, name: "  " }),
    "components.button.name must be text that is not blank.",
    "both reject",
  ],
  [
    "a blank description",
    withButton({ ...validButton, description: "  " }),
    "components.button.description must be text that is not blank.",
    "both reject",
  ],
  [
    "a blank prop description",
    withButton({
      ...validButton,
      props: {
        size: {
          default: "md",
          description: "  ",
          type: "enum",
          values: ["md"],
        },
      },
    }),
    "components.button.props.size.description must be text that is not blank.",
    "both reject",
  ],
  [
    "a blank part description",
    withButton({ ...validButton, parts: { icon: { description: "  " } } }),
    "components.button.parts.icon.description must be text that is not blank.",
    "both reject",
  ],
  [
    "a blank inherits",
    withButton({ ...validButton, platforms: { web: { inherits: "  " } } }),
    "components.button.platforms.web.inherits must be text that is not blank.",
    "both reject",
  ],
  [
    "a blank accessibility role",
    withButton({ ...validButton, accessibility: { role: "  " } }),
    "components.button.accessibility.role must be text that is not blank.",
    "both reject",
  ],
  [
    "a blank enum value",
    withButton({
      ...validButton,
      props: {
        size: { description: "Size.", type: "enum", values: ["md", " "] },
      },
    }),
    "components.button.props.size.values must hold numbers or text that is not blank.",
    "both reject",
  ],
  [
    "an unknown field",
    withButton({ ...validButton, sizes: ["md"] }),
    "components.button.sizes is not a contract field.",
    "both reject",
  ],
  [
    "no platform",
    withButton({ ...validButton, platforms: {} }),
    "components.button.platforms must list at least one platform.",
    "both reject",
  ],
  [
    "an unknown platform",
    withButton({ ...validButton, platforms: { ios: {} } }),
    "components.button.platforms.ios is not a platform.",
    "both reject",
  ],
  [
    "an unknown prop type",
    withButton({
      ...validButton,
      props: { onPress: { description: "Press.", type: "function" } },
    }),
    `components.button.props.onPress.type must be one of ${contractPropertyTypes.join(", ")}.`,
    "both reject",
  ],
  [
    "an enum without values",
    withButton({
      ...validButton,
      props: { size: { description: "Size.", type: "enum" } },
    }),
    "components.button.props.size.values must list at least one value.",
    "both reject",
  ],
  [
    "values on a non-enum prop",
    withButton({
      ...validButton,
      props: {
        disabled: { description: "Off.", type: "boolean", values: [true] },
      },
    }),
    "components.button.props.disabled.values is only for enum props.",
    "both reject",
  ],
  [
    "duplicate values",
    withButton({
      ...validButton,
      props: {
        size: { description: "Size.", type: "enum", values: ["md", "md"] },
      },
    }),
    "components.button.props.size.values must be unique.",
    "both reject",
  ],
  [
    "a required prop with a default",
    withButton({
      ...validButton,
      props: {
        label: {
          default: "Go",
          description: "Label.",
          required: true,
          type: "string",
        },
      },
    }),
    "components.button.props.label cannot be required and have a default.",
    "both reject",
  ],
  [
    "a label without a required flag",
    withButton({
      ...validButton,
      accessibility: {
        labels: { name: { description: "Name." } },
        role: "button",
      },
    }),
    "components.button.accessibility.labels.name.required is required.",
    "both reject",
  ],
  [
    "a label whose required flag is not a boolean",
    withButton({
      ...validButton,
      accessibility: {
        labels: { name: { description: "Name.", required: "yes" } },
        role: "button",
      },
    }),
    "components.button.accessibility.labels.name.required must be a boolean.",
    "both reject",
  ],
  [
    "a part without a description",
    withButton({ ...validButton, parts: { icon: {} } }),
    "components.button.parts.icon.description is required.",
    "both reject",
  ],
  [
    "an intent that is not an input intent",
    withIntents(["activate", "swipe"]),
    `components.button.intents."swipe" is not an input intent; use one of ${inputIntents.join(", ")}.`,
    "both reject",
  ],
  [
    "an intent that is not text",
    withIntents([1]),
    `components.button.intents.1 is not an input intent; use one of ${inputIntents.join(", ")}.`,
    "both reject",
  ],
  [
    "a repeated intent",
    withIntents(["activate", "activate"]),
    "components.button.intents must be unique.",
    "both reject",
  ],
  [
    "an empty intent list",
    withIntents([]),
    "components.button.intents must list at least one intent.",
    "both reject",
  ],
  [
    "intents that are not a list",
    withIntents("activate"),
    "components.button.intents must be an array.",
    "both reject",
  ],
  [
    "a non-kebab-case id",
    { components: { buttonGroup: validButton }, version: "1.0.0" },
    "components.buttonGroup must be a kebab-case id.",
    "both reject",
  ],
  [
    "a version that is not semver",
    { components: {}, version: "1" },
    "contracts.version must be a semver version such as 1.0.0.",
    "both reject",
  ],
  [
    "a value that is not an object",
    [],
    "contracts must be an object.",
    "both reject",
  ],
  [
    "a default outside the values",
    withButton({
      ...validButton,
      props: {
        size: {
          default: "xl",
          description: "Size.",
          type: "enum",
          values: ["md"],
        },
      },
    }),
    "components.button.props.size.default must be one of its values.",
    "validator only",
  ],
  [
    "a platform that changes a shared prop's type",
    webSize({ description: "Size.", type: "string" }),
    "components.button.platforms.web.props.size must keep the shared type.",
    "validator only",
  ],
  [
    "a platform that drops a shared value",
    webSize({
      default: "md",
      description: "Size.",
      type: "enum",
      values: ["lg"],
    }),
    "components.button.platforms.web.props.size must keep every shared value (missing md).",
    "validator only",
  ],
  [
    "a platform that changes the shared default",
    webSize({
      default: "lg",
      description: "Size.",
      type: "enum",
      values: ["md", "lg"],
    }),
    "components.button.platforms.web.props.size must keep the shared default.",
    "validator only",
  ],
];

describe("validateComponentContracts", () => {
  it("accepts the published contracts, as does the JSON Schema", () => {
    const published = readJson("component-contracts.json");
    expect(validateComponentContracts(componentContracts)).toEqual([]);
    expect(validateComponentContracts(published)).toEqual([]);
    expect(schemaAccepts(published)).toBe(true);
  });

  it("accepts a minimal contract, as does the JSON Schema", () => {
    expect(validateComponentContracts(withButton(validButton))).toEqual([]);
    expect(schemaAccepts(withButton(validButton))).toBe(true);
  });

  it.each(inputIntents)(
    "accepts the %s intent, as does the JSON Schema",
    (name) => {
      const contracts = withIntents([name]);
      expect(validateComponentContracts(contracts)).toEqual([]);
      expect(schemaAccepts(contracts)).toBe(true);
    },
  );

  it("accepts every intent at once, as does the JSON Schema", () => {
    const everyIntent: readonly InputIntentName[] = inputIntents;
    const contracts = withIntents(everyIntent);
    expect(validateComponentContracts(contracts)).toEqual([]);
    expect(schemaAccepts(contracts)).toBe(true);
  });

  it("lists no intents in the published contracts until S2 adds the A4 matrix", () => {
    const published = readJson("component-contracts.json");
    const components =
      typeof published === "object" &&
      published !== null &&
      "components" in published &&
      typeof published.components === "object" &&
      published.components !== null
        ? Object.entries(published.components)
        : [];
    const listing = components
      .filter(
        ([, contract]) =>
          typeof contract === "object" &&
          contract !== null &&
          "intents" in contract,
      )
      .map(([id]) => id);
    expect(listing, "add an A4 parity row (S2) before listing intents").toEqual(
      [],
    );
  });

  it.each(contractPropertyTypes)(
    "accepts a %s prop, as does the JSON Schema",
    (type) => {
      const contracts = withButton({
        ...validButton,
        props: {
          ...validButton.props,
          extra: {
            description: "Extra.",
            type,
            ...(type === "enum" ? { values: ["a"] } : {}),
          },
        },
      });
      expect(validateComponentContracts(contracts)).toEqual([]);
      expect(schemaAccepts(contracts)).toBe(true);
    },
  );

  it.each(rejections)("rejects %s", (...[, contracts, problem, verdict]) => {
    expect(validateComponentContracts(contracts)).toContain(problem);
    expect(schemaAccepts(contracts)).toBe(verdict === "validator only");
  });
});
