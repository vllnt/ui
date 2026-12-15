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

const withProperty = (property: unknown): unknown =>
  withButton({ ...validButton, props: { size: property } });

const webSize = (size: unknown): unknown =>
  withButton({ ...validButton, platforms: { web: { props: { size } } } });

const sharedSize = {
  default: "md",
  description: "Size.",
  type: "enum",
  values: ["md", "lg"],
};

const webSizeOver = (shared: unknown, size: unknown): unknown =>
  withButton({
    ...validButton,
    platforms: { web: { props: { size } } },
    props: { size: shared },
  });

const contractFields =
  "accessibility, description, intents, name, parts, platforms, props, states";

const propertyFields = "default, description, required, type, values";

/** Text as an error message quotes it: the first 60 characters, then `…`. */
const cut = (text: string): string => `${text.slice(0, 60)}…`;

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
    "components.button.name is missing; use text that is not blank.",
    "both reject",
  ],
  [
    "a blank name",
    withButton({ ...validButton, name: "  " }),
    'components.button.name is "  "; use text that is not blank.',
    "both reject",
  ],
  [
    "a blank description",
    withButton({ ...validButton, description: "  " }),
    'components.button.description is "  "; use text that is not blank.',
    "both reject",
  ],
  [
    "a blank prop description",
    withProperty({
      default: "md",
      description: "  ",
      type: "enum",
      values: ["md"],
    }),
    'components.button.props.size.description is "  "; use text that is not blank.',
    "both reject",
  ],
  [
    "a blank part description",
    withButton({ ...validButton, parts: { icon: { description: "  " } } }),
    'components.button.parts.icon.description is "  "; use text that is not blank.',
    "both reject",
  ],
  [
    "a part without a description",
    withButton({ ...validButton, parts: { icon: {} } }),
    "components.button.parts.icon.description is missing; use text that is not blank.",
    "both reject",
  ],
  [
    "a part that is not an object",
    withButton({ ...validButton, parts: { icon: "round" } }),
    'components.button.parts.icon is "round"; use an object with description.',
    "both reject",
  ],
  [
    "parts that are not an object",
    withButton({ ...validButton, parts: [] }),
    "components.button.parts is a list of 0 items; use an object that maps each name to an object with description.",
    "both reject",
  ],
  [
    "a blank inherits",
    withButton({ ...validButton, platforms: { web: { inherits: "  " } } }),
    'components.button.platforms.web.inherits is "  "; use text that is not blank.',
    "both reject",
  ],
  [
    "a blank accessibility role",
    withButton({ ...validButton, accessibility: { role: "  " } }),
    'components.button.accessibility.role is "  "; use text that is not blank.',
    "both reject",
  ],
  [
    "accessibility that is not an object",
    withButton({ ...validButton, accessibility: "button" }),
    'components.button.accessibility is "button"; use an object with role.',
    "both reject",
  ],
  [
    "a blank enum value",
    withProperty({ description: "Size.", type: "enum", values: ["md", " "] }),
    'components.button.props.size.values[1] is " "; use a number or text that is not blank.',
    "both reject",
  ],
  [
    "an unknown field",
    withButton({ ...validButton, sizes: ["md"] }),
    `components.button.sizes is not a contract field; remove it, or use one of ${contractFields}.`,
    "both reject",
  ],
  [
    "an unknown prop field",
    withProperty({ description: "Size.", type: "string", unit: "px" }),
    `components.button.props.size.unit is not a contract field; remove it, or use one of ${propertyFields}.`,
    "both reject",
  ],
  [
    "an unknown platform field",
    withButton({ ...validButton, platforms: { web: { styles: {} } } }),
    "components.button.platforms.web.styles is not a contract field; remove it, or use one of inherits, props.",
    "both reject",
  ],
  [
    "a contract that is not an object",
    withButton("button"),
    'components.button is "button"; use an object with description, name, platforms and props.',
    "both reject",
  ],
  [
    "props that are not an object",
    withButton({ ...validButton, props: 3 }),
    "components.button.props is 3; use an object that maps each prop name to its definition.",
    "both reject",
  ],
  [
    "a prop that is not an object",
    withProperty(true),
    "components.button.props.size is true; use an object with description and type.",
    "both reject",
  ],
  [
    "no platform",
    withButton({ ...validButton, platforms: {} }),
    "components.button.platforms is an object with no platforms; add one of web, native.",
    "both reject",
  ],
  [
    "platforms that are not an object",
    withButton({ ...validButton, platforms: ["web"] }),
    "components.button.platforms is a list of 1 item; use an object keyed by platform, one of web, native.",
    "both reject",
  ],
  [
    "an unknown platform",
    withButton({ ...validButton, platforms: { ios: {} } }),
    "components.button.platforms.ios is not a platform; use one of web, native.",
    "both reject",
  ],
  [
    "a platform that is not an object",
    withButton({ ...validButton, platforms: { web: "yes" } }),
    'components.button.platforms.web is "yes"; use an object with inherits or props.',
    "both reject",
  ],
  [
    "an unknown prop type",
    withButton({
      ...validButton,
      props: { onPress: { description: "Press.", type: "function" } },
    }),
    `components.button.props.onPress.type is "function"; use one of ${contractPropertyTypes.join(", ")}.`,
    "both reject",
  ],
  [
    "a prop without a type",
    withProperty({ description: "Size." }),
    `components.button.props.size.type is missing; use one of ${contractPropertyTypes.join(", ")}.`,
    "both reject",
  ],
  [
    "an enum without values",
    withProperty({ description: "Size.", type: "enum" }),
    "components.button.props.size.values is missing; use a list of one or more numbers or text that is not blank.",
    "both reject",
  ],
  [
    "an enum with an empty list of values",
    withProperty({ description: "Size.", type: "enum", values: [] }),
    "components.button.props.size.values is a list of 0 items; use a list of one or more numbers or text that is not blank.",
    "both reject",
  ],
  [
    "an enum whose values are not a list",
    withProperty({ description: "Size.", type: "enum", values: "md" }),
    'components.button.props.size.values is "md"; use a list of one or more numbers or text that is not blank.',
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
    "components.button.props.disabled.values is a list of 1 item; remove it, because only an enum prop has values.",
    "both reject",
  ],
  [
    "duplicate values",
    withProperty({ description: "Size.", type: "enum", values: ["md", "md"] }),
    'components.button.props.size.values[1] is "md", which an earlier value already lists; remove it.',
    "both reject",
  ],
  [
    "a required flag that is not a boolean",
    withProperty({ description: "Size.", required: "yes", type: "string" }),
    'components.button.props.size.required is "yes"; use true or false.',
    "both reject",
  ],
  [
    "a default that is not a boolean, number or string",
    withProperty({ default: [], description: "Size.", type: "string" }),
    "components.button.props.size.default is a list of 0 items; use a boolean, number or string.",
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
    'components.button.props.label.default is "Go" on a required prop; remove the default, or remove required.',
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
    "components.button.accessibility.labels.name.required is missing; use true or false.",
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
    'components.button.accessibility.labels.name.required is "yes"; use true or false.',
    "both reject",
  ],
  [
    "an intent that is not an input intent",
    withIntents(["activate", "swipe"]),
    `components.button.intents[1] is "swipe"; use one of ${inputIntents.join(", ")}.`,
    "both reject",
  ],
  [
    "an intent that is not text",
    withIntents([1]),
    `components.button.intents[0] is 1; use one of ${inputIntents.join(", ")}.`,
    "both reject",
  ],
  [
    "a repeated intent",
    withIntents(["activate", "activate"]),
    'components.button.intents[1] is "activate", which an earlier intent already lists; remove it.',
    "both reject",
  ],
  [
    "an empty intent list",
    withIntents([]),
    `components.button.intents is a list of 0 items; use a list of unique names from ${inputIntents.join(", ")}.`,
    "both reject",
  ],
  [
    "intents that are not a list",
    withIntents("activate"),
    `components.button.intents is "activate"; use a list of unique names from ${inputIntents.join(", ")}.`,
    "both reject",
  ],
  [
    "a non-kebab-case id",
    { components: { buttonGroup: validButton }, version: "1.0.0" },
    "components.buttonGroup is not a kebab-case id; use lowercase words joined by hyphens, such as button-group.",
    "both reject",
  ],
  [
    "components that are not an object",
    { components: [], version: "1.0.0" },
    "contracts.components is a list of 0 items; use an object with one contract per kebab-case component id.",
    "both reject",
  ],
  [
    "a version that is not semver",
    { components: {}, version: "1" },
    'contracts.version is "1"; use a semver version such as 1.0.0.',
    "both reject",
  ],
  [
    "a missing version",
    { components: {} },
    "contracts.version is missing; use a semver version such as 1.0.0.",
    "both reject",
  ],
  [
    "a value that is not an object",
    [],
    "contracts is a list of 0 items; use an object with components and version.",
    "both reject",
  ],
  [
    "a default outside the values",
    withProperty({
      default: "xl",
      description: "Size.",
      type: "enum",
      values: ["md", "lg"],
    }),
    'components.button.props.size.default is "xl"; use one of "md", "lg".',
    "validator only",
  ],
  [
    "a platform that changes a shared prop's type",
    webSize({ description: "Size.", type: "string" }),
    'components.button.platforms.web.props.size.type is "string"; use "enum", the type of the shared prop.',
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
    'components.button.platforms.web.props.size.values is a list of 1 item; use a list that includes the shared value "md".',
    "validator only",
  ],
  [
    "a platform that drops several shared values",
    webSizeOver(sharedSize, {
      default: "md",
      description: "Size.",
      type: "enum",
      values: ["xl"],
    }),
    'components.button.platforms.web.props.size.values is a list of 1 item; use a list that includes the shared values "md", "lg".',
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
    'components.button.platforms.web.props.size.default is "lg"; use "md", the default of the shared prop.',
    "validator only",
  ],
  [
    "a platform that drops the shared default",
    webSize({ description: "Size.", type: "enum", values: ["md", "lg"] }),
    'components.button.platforms.web.props.size.default is missing; use "md", the default of the shared prop.',
    "validator only",
  ],
  [
    "a platform that adds a default the shared prop lacks",
    webSizeOver(
      { description: "Size.", type: "enum", values: ["md", "lg"] },
      {
        default: "lg",
        description: "Size.",
        type: "enum",
        values: ["md", "lg"],
      },
    ),
    'components.button.platforms.web.props.size.default is "lg"; remove it, because the shared prop has no default.',
    "validator only",
  ],
];

/** The shape every problem takes: what is wrong, then `;` and the next step. */
const hasNextStep = / (is|are) .+; (add|remove|use) /;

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

  it.each(rejections)(
    "gives every problem for %s a next step",
    (...[, contracts]) => {
      expect(
        validateComponentContracts(contracts).filter(
          (problem) => !hasNextStep.test(problem),
        ),
      ).toEqual([]);
    },
  );

  it('tells the number 1 from the text "1" when it lists the values a default may take', () => {
    expect(
      validateComponentContracts(
        withProperty({
          default: 1,
          description: "Size.",
          type: "enum",
          values: ["1", 2],
        }),
      ),
    ).toContain(
      'components.button.props.size.default is 1; use one of "1", 2.',
    );
  });

  describe("with very long values and names", () => {
    const huge = "x".repeat(10_000);
    const hugeId = "A".repeat(10_000);

    it("cuts a long default", () => {
      expect(
        validateComponentContracts(
          withProperty({
            default: huge,
            description: "Size.",
            type: "enum",
            values: ["md"],
          }),
        ),
      ).toContain(
        `components.button.props.size.default is "${cut(huge)}"; use one of "md".`,
      );
    });

    it("cuts a long repeated enum value", () => {
      expect(
        validateComponentContracts(
          withProperty({
            description: "Size.",
            type: "enum",
            values: [huge, huge],
          }),
        ),
      ).toContain(
        `components.button.props.size.values[1] is "${cut(huge)}", which an earlier value already lists; remove it.`,
      );
    });

    it("cuts the name of a field that is not part of the contract", () => {
      expect(
        validateComponentContracts(withButton({ ...validButton, [huge]: 1 })),
      ).toContain(
        `components.button.${cut(huge)} is not a contract field; remove it, or use one of ${contractFields}.`,
      );
    });

    it("cuts a component id that is not kebab-case", () => {
      expect(
        validateComponentContracts({
          components: { [hugeId]: validButton },
          version: "1.0.0",
        }),
      ).toContain(
        `components.${cut(hugeId)} is not a kebab-case id; use lowercase words joined by hyphens, such as button-group.`,
      );
    });

    it("keeps every problem short when names are long in every place a name becomes a path", () => {
      const problems = validateComponentContracts({
        components: {
          [hugeId]: {
            ...validButton,
            accessibility: {
              labels: { [huge]: { description: "Label.", required: "yes" } },
              role: "button",
            },
            parts: { [huge]: "not an object" },
            platforms: {
              [huge]: {},
              web: {
                props: {
                  [huge]: { description: "Long.", type: "string" },
                  size: { [huge]: 1 },
                },
              },
            },
            props: {
              ...validButton.props,
              [`${huge}2`]: "not an object",
              [huge]: { description: "Long.", type: "boolean" },
            },
            states: { [huge]: "not an object" },
          },
        },
        version: "1.0.0",
      });
      expect(problems.length).toBeGreaterThanOrEqual(8);
      expect(problems.filter((problem) => problem.length > 500)).toEqual([]);
    });
  });

  it("reports a missing key once, with what to use", () => {
    const problems = validateComponentContracts(
      withButton({ ...validButton, parts: { icon: {} } }),
    );
    expect(
      problems.filter((problem) => problem.includes("parts.icon.description")),
    ).toEqual([
      "components.button.parts.icon.description is missing; use text that is not blank.",
    ]);
  });
});
