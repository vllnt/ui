import { readFileSync } from "node:fs";

import {
  componentContracts,
  contractPropertyTypes,
  validateComponentContracts,
} from "./index";

const readJson = (name: string): unknown =>
  JSON.parse(readFileSync(new URL(`../${name}`, import.meta.url), "utf8"));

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

describe("validateComponentContracts", () => {
  it("accepts the published contracts", () => {
    expect(validateComponentContracts(componentContracts)).toEqual([]);
    expect(
      validateComponentContracts(readJson("component-contracts.json")),
    ).toEqual([]);
  });

  it("accepts a minimal contract", () => {
    expect(validateComponentContracts(withButton(validButton))).toEqual([]);
  });

  it.each([
    [
      "a missing field",
      { ...validButton, name: undefined },
      "components.button.name must be non-empty text.",
    ],
    [
      "an unknown field",
      { ...validButton, sizes: ["md"] },
      "components.button.sizes is not a contract field.",
    ],
    [
      "no platform",
      { ...validButton, platforms: {} },
      "components.button.platforms must list at least one platform.",
    ],
    [
      "an unknown platform",
      { ...validButton, platforms: { ios: {} } },
      "components.button.platforms.ios is not a platform.",
    ],
    [
      "an unknown prop type",
      {
        ...validButton,
        props: { onPress: { description: "Press.", type: "function" } },
      },
      `components.button.props.onPress.type must be one of ${contractPropertyTypes.join(", ")}.`,
    ],
    [
      "an enum without values",
      {
        ...validButton,
        props: { size: { description: "Size.", type: "enum" } },
      },
      "components.button.props.size.values must list at least one value.",
    ],
    [
      "values on a non-enum prop",
      {
        ...validButton,
        props: {
          disabled: { description: "Off.", type: "boolean", values: [true] },
        },
      },
      "components.button.props.disabled.values is only for enum props.",
    ],
    [
      "duplicate values",
      {
        ...validButton,
        props: {
          size: { description: "Size.", type: "enum", values: ["md", "md"] },
        },
      },
      "components.button.props.size.values must be unique.",
    ],
    [
      "a default outside the values",
      {
        ...validButton,
        props: {
          size: {
            default: "xl",
            description: "Size.",
            type: "enum",
            values: ["md"],
          },
        },
      },
      "components.button.props.size.default must be one of its values.",
    ],
    [
      "a required prop with a default",
      {
        ...validButton,
        props: {
          label: {
            default: "Go",
            description: "Label.",
            required: true,
            type: "string",
          },
        },
      },
      "components.button.props.label cannot be required and have a default.",
    ],
    [
      "a platform that changes a shared prop's type",
      {
        ...validButton,
        platforms: {
          web: { props: { size: { description: "Size.", type: "string" } } },
        },
      },
      "components.button.platforms.web.props.size must keep the shared type.",
    ],
    [
      "a label without a required flag",
      {
        ...validButton,
        accessibility: {
          labels: { name: { description: "Name." } },
          role: "button",
        },
      },
      "components.button.accessibility.labels.name.required is required.",
    ],
    [
      "a part without a description",
      { ...validButton, parts: { icon: {} } },
      "components.button.parts.icon.description is required.",
    ],
  ])("rejects %s", (_case, button, problem) => {
    expect(validateComponentContracts(withButton(button))).toContain(problem);
  });

  it("rejects a non-kebab-case id and a bad version", () => {
    expect(
      validateComponentContracts({
        components: { buttonGroup: validButton },
        version: "1",
      }),
    ).toEqual([
      "contracts.version must be a semver version such as 1.0.0.",
      "components.buttonGroup must be a kebab-case id.",
    ]);
  });

  it("rejects a label whose required flag is not a boolean", () => {
    expect(
      validateComponentContracts(
        withButton({
          ...validButton,
          accessibility: {
            labels: { name: { description: "Name.", required: "yes" } },
            role: "button",
          },
        }),
      ),
    ).toEqual([
      "components.button.accessibility.labels.name.required must be a boolean.",
    ]);
  });

  it("rejects a value that is not an object", () => {
    expect(validateComponentContracts([])).toEqual([
      "contracts must be an object.",
    ]);
  });
});

describe("component-contracts.schema.json", () => {
  type Schema = {
    $defs: {
      component: { properties: Record<string, unknown>; required: string[] };
      prop: {
        properties: { type: { enum: string[] } } & Record<string, unknown>;
        required: string[];
      };
    };
  };
  const schema = readJson("component-contracts.schema.json") as Schema;

  it("lists the same prop types as the validator", () => {
    expect(schema.$defs.prop.properties.type.enum).toEqual([
      ...contractPropertyTypes,
    ]);
  });

  it("lists the same component and prop fields as the validator", () => {
    expect(Object.keys(schema.$defs.component.properties).sort()).toEqual([
      "accessibility",
      "description",
      "name",
      "parts",
      "platforms",
      "props",
      "states",
    ]);
    expect(schema.$defs.component.required.sort()).toEqual([
      "description",
      "name",
      "platforms",
      "props",
    ]);
    expect(Object.keys(schema.$defs.prop.properties).sort()).toEqual([
      "default",
      "description",
      "required",
      "type",
      "values",
    ]);
  });
});
