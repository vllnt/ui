import { type InputIntentName, inputIntents } from "./intents";
import { type ComponentPlatform, isComponentPlatform } from "./platform";

/**
 * The value kinds a contract prop can take.
 *
 * - `boolean`, `number`, `string`: the plain value.
 * - `enum`: one of the listed `values` (variants and sizes are enum props).
 * - `text`: text content, a string or a number.
 * - `node`: renderable content (a React node on web and native).
 * - `style`: a renderer style object, for a platform's props.
 */
export const contractPropertyTypes = [
  "boolean",
  "enum",
  "node",
  "number",
  "string",
  "style",
  "text",
] as const;

/** A value kind a contract prop can take. See {@link contractPropertyTypes}. */
export type ContractPropertyType = (typeof contractPropertyTypes)[number];

/** A value an enum prop or a default can hold. */
export type ContractValue = boolean | number | string;

/** One prop of a component contract. */
export type ContractProperty = {
  /** The prop's value when the caller leaves it out. */
  readonly default?: ContractValue;
  /** What the prop does, written for the person or agent choosing a value. */
  readonly description: string;
  /** Whether a caller must pass it. Absent means optional. */
  readonly required?: boolean;
  readonly type: ContractPropertyType;
  /** The allowed values. Required for `enum` props, absent for the others. */
  readonly values?: readonly (number | string)[];
};

/** Props by name. */
export type ContractProps = Readonly<Record<string, ContractProperty>>;

/** What a component looks like on one renderer. */
export type ContractPlatform = {
  /** Host props the renderer forwards unchanged, in words (for example "button element attributes"). */
  readonly inherits?: string;
  /** Props this renderer adds, or shared props it widens (same `type`, more `values`). */
  readonly props?: ContractProps;
};

/** A text alternative that assistive technology reads for the component. */
export type ContractLabel = {
  readonly description: string;
  readonly required: boolean;
};

/** The component's accessibility contract. */
export type ContractAccessibility = {
  /** Labels by name, such as the accessible name or a description. */
  readonly labels?: Readonly<Record<string, ContractLabel>>;
  /** The WAI-ARIA role the component exposes. A React Native role can use another name for it (`heading` is `header`). */
  readonly role: string;
};

/** A named piece of a compound component, such as `CardHeader`. */
export type ContractPart = {
  readonly description: string;
};

/** A state the component draws differently, such as `disabled` or `pressed`. */
export type ContractState = {
  readonly description: string;
};

/**
 * The renderer-neutral description of one component: its purpose, the
 * props it takes on every platform, its states, accessibility and parts.
 */
export type ComponentContract = {
  readonly accessibility?: ContractAccessibility;
  /** What the component is for and when to choose it. */
  readonly description: string;
  /**
   * The input intents that run the component's actions as a key does. A
   * component that lists one gives it the same effect as its key.
   */
  readonly intents?: readonly InputIntentName[];
  /** The exported component name, such as `Button`. */
  readonly name: string;
  readonly parts?: Readonly<Record<string, ContractPart>>;
  /** The supported renderers, each with its own props. */
  readonly platforms: Readonly<
    Partial<Record<ComponentPlatform, ContractPlatform>>
  >;
  /** Props every listed platform takes with the same name, type and values. */
  readonly props: ContractProps;
  readonly states?: Readonly<Record<string, ContractState>>;
};

/** The contents of `component-contracts.json`. */
export type ComponentContracts = {
  readonly $schema?: string;
  /** Contracts by kebab-case component id, such as `button`. */
  readonly components: Readonly<Record<string, ComponentContract>>;
  /** The contract format version (semver). */
  readonly version: string;
};

type Shape = Readonly<Record<string, unknown>>;

const isShape = (value: unknown): value is Shape =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isText = (value: unknown): value is string =>
  typeof value === "string" && value.trim().length > 0;

const knownPropertyTypes: ReadonlySet<unknown> = new Set(contractPropertyTypes);

const isContractValue = (value: unknown): value is ContractValue =>
  typeof value === "boolean" ||
  typeof value === "number" ||
  typeof value === "string";

/** Problems with the keys of `value`: unknown keys and missing required ones. */
function checkKeys(
  value: Shape,
  path: string,
  keys: { optional?: readonly string[]; required: readonly string[] },
): string[] {
  const allowed = new Set([...keys.required, ...(keys.optional ?? [])]);
  return [
    ...keys.required
      .filter((key) => !(key in value))
      .map((key) => `${path}.${key} is required.`),
    ...Object.keys(value)
      .filter((key) => !allowed.has(key))
      .map((key) => `${path}.${key} is not a contract field.`),
  ];
}

/** Problems with a `{ name: { description } }` map, such as parts or states; `fields` are the entries' other required fields. */
function checkDescribed(
  value: unknown,
  path: string,
  fields: readonly string[] = [],
): string[] {
  if (!isShape(value)) return [`${path} must be an object.`];
  return Object.entries(value).flatMap(([name, entry]) => {
    if (!isShape(entry)) return [`${path}.${name} must be an object.`];
    return [
      ...checkKeys(entry, `${path}.${name}`, {
        required: ["description", ...fields],
      }),
      ...(isText(entry.description)
        ? []
        : [`${path}.${name}.description must be text that is not blank.`]),
    ];
  });
}

function checkValues(property: Shape, path: string): string[] {
  const { type, values } = property;
  if (type !== "enum") {
    return "values" in property
      ? [`${path}.values is only for enum props.`]
      : [];
  }
  if (!Array.isArray(values) || values.length === 0) {
    return [`${path}.values must list at least one value.`];
  }
  return [
    ...(values.every((value) => typeof value === "number" || isText(value))
      ? []
      : [`${path}.values must hold numbers or text that is not blank.`]),
    ...(new Set(values).size === values.length
      ? []
      : [`${path}.values must be unique.`]),
  ];
}

function checkDefault(property: Shape, path: string): string[] {
  if (!("default" in property)) return [];
  const { default: value, required, type, values } = property;
  if (!isContractValue(value)) {
    return [`${path}.default must be a boolean, number or string.`];
  }
  if (required === true) {
    return [`${path} cannot be required and have a default.`];
  }
  if (type === "enum" && Array.isArray(values) && !values.includes(value)) {
    return [`${path}.default must be one of its values.`];
  }
  return [];
}

function checkProperty(property: unknown, path: string): string[] {
  if (!isShape(property)) return [`${path} must be an object.`];
  return [
    ...checkKeys(property, path, {
      optional: ["default", "required", "values"],
      required: ["description", "type"],
    }),
    ...(isText(property.description)
      ? []
      : [`${path}.description must be text that is not blank.`]),
    ...(knownPropertyTypes.has(property.type)
      ? []
      : [`${path}.type must be one of ${contractPropertyTypes.join(", ")}.`]),
    ...("required" in property && typeof property.required !== "boolean"
      ? [`${path}.required must be a boolean.`]
      : []),
    ...checkValues(property, path),
    ...checkDefault(property, path),
  ];
}

function checkProps(props: unknown, path: string): string[] {
  if (!isShape(props)) return [`${path} must be an object.`];
  return Object.entries(props).flatMap(([name, property]) =>
    checkProperty(property, `${path}.${name}`),
  );
}

/** A platform prop that restates a shared prop widens it and nothing else: same type, every shared value, same default. */
function checkRestated(base: Shape, property: Shape, path: string): string[] {
  if (base.type !== property.type)
    return [`${path} must keep the shared type.`];
  const own = Array.isArray(property.values) ? property.values : [];
  const missing = (Array.isArray(base.values) ? base.values : []).filter(
    (value) => !own.includes(value),
  );
  return [
    ...(missing.length > 0
      ? [
          `${path} must keep every shared value (missing ${missing.join(", ")}).`,
        ]
      : []),
    ...(base.default === property.default
      ? []
      : [`${path} must keep the shared default.`]),
  ];
}

function restatedProps(shared: Shape, own: Shape, path: string): string[] {
  return Object.entries(own).flatMap(([name, property]) => {
    const base = shared[name];
    return isShape(property) && isShape(base)
      ? checkRestated(base, property, `${path}.props.${name}`)
      : [];
  });
}

function checkPlatforms(contract: Shape, path: string): string[] {
  const { platforms, props } = contract;
  if (!isShape(platforms)) return [`${path} must be an object.`];
  if (Object.keys(platforms).length === 0) {
    return [`${path} must list at least one platform.`];
  }
  const shared = isShape(props) ? props : {};
  return Object.entries(platforms).flatMap(([platform, entry]) => {
    const at = `${path}.${platform}`;
    if (!isComponentPlatform(platform)) return [`${at} is not a platform.`];
    if (!isShape(entry)) return [`${at} must be an object.`];
    return [
      ...checkKeys(entry, at, {
        optional: ["inherits", "props"],
        required: [],
      }),
      ...("inherits" in entry && !isText(entry.inherits)
        ? [`${at}.inherits must be text that is not blank.`]
        : []),
      ...("props" in entry ? checkProps(entry.props, `${at}.props`) : []),
      ...(isShape(entry.props) ? restatedProps(shared, entry.props, at) : []),
    ];
  });
}

function checkAccessibility(value: unknown, path: string): string[] {
  if (!isShape(value)) return [`${path} must be an object.`];
  const { labels, role } = value;
  return [
    ...checkKeys(value, path, { optional: ["labels"], required: ["role"] }),
    ...(isText(role) ? [] : [`${path}.role must be text that is not blank.`]),
    ...("labels" in value
      ? checkDescribed(labels, `${path}.labels`, ["required"])
      : []),
    ...Object.entries(isShape(labels) ? labels : {})
      .filter(
        ([, label]) =>
          isShape(label) &&
          "required" in label &&
          typeof label.required !== "boolean",
      )
      .map(([name]) => `${path}.labels.${name}.required must be a boolean.`),
  ];
}

const knownIntents: ReadonlySet<unknown> = new Set(inputIntents);

function checkIntents(intents: unknown, path: string): string[] {
  if (!Array.isArray(intents)) return [`${path} must be an array.`];
  if (intents.length === 0) return [`${path} must list at least one intent.`];
  return [
    ...intents
      .filter((name) => !knownIntents.has(name))
      .map(
        (name) =>
          `${path}.${JSON.stringify(name)} is not an input intent; use one of ${inputIntents.join(", ")}.`,
      ),
    ...(new Set(intents).size === intents.length
      ? []
      : [`${path} must be unique.`]),
  ];
}

function checkContract(contract: unknown, path: string): string[] {
  if (!isShape(contract)) return [`${path} must be an object.`];
  return [
    ...checkKeys(contract, path, {
      optional: ["accessibility", "intents", "parts", "states"],
      required: ["description", "name", "platforms", "props"],
    }),
    ...(isText(contract.name)
      ? []
      : [`${path}.name must be text that is not blank.`]),
    ...(isText(contract.description)
      ? []
      : [`${path}.description must be text that is not blank.`]),
    ...checkProps(contract.props, `${path}.props`),
    ...checkPlatforms(contract, `${path}.platforms`),
    ...("accessibility" in contract
      ? checkAccessibility(contract.accessibility, `${path}.accessibility`)
      : []),
    ...("intents" in contract
      ? checkIntents(contract.intents, `${path}.intents`)
      : []),
    ...("parts" in contract
      ? checkDescribed(contract.parts, `${path}.parts`)
      : []),
    ...("states" in contract
      ? checkDescribed(contract.states, `${path}.states`)
      : []),
  ];
}

/**
 * Checks a parsed `component-contracts.json` against the contract format.
 * Needs no dependency, so agents and scripts can run it on contracts they
 * read or write.
 *
 * @param value - The parsed JSON.
 * @returns Every problem as a sentence naming its path; empty when valid.
 * @example
 * validateComponentContracts(JSON.parse(source)); // [] when valid
 */
export function validateComponentContracts(value: unknown): string[] {
  if (!isShape(value)) return ["contracts must be an object."];
  const { components, version } = value;
  return [
    ...checkKeys(value, "contracts", {
      optional: ["$schema"],
      required: ["components", "version"],
    }),
    ...(typeof version === "string" && /^\d+\.\d+\.\d+$/.test(version)
      ? []
      : ["contracts.version must be a semver version such as 1.0.0."]),
    ...(isShape(components)
      ? Object.entries(components).flatMap(([id, contract]) => [
          ...(/^[a-z][a-z0-9-]*$/.test(id)
            ? []
            : [`components.${id} must be a kebab-case id.`]),
          ...checkContract(contract, `components.${id}`),
        ])
      : ["contracts.components must be an object."]),
  ];
}

type IsEqual<TLeft, TRight> = [TLeft] extends [TRight]
  ? [TRight] extends [TLeft]
    ? true
    : false
  : false;

type NoProps = object;

type PlatformOwnProps<
  TContract extends ComponentContract,
  TPlatform extends ComponentPlatform,
> =
  NonNullable<TContract["platforms"][TPlatform]> extends {
    readonly props: infer TOwn extends ContractProps;
  }
    ? TOwn
    : NoProps;

/** The props a component declares on one platform: the shared props, with that platform's own props added or restated. */
export type ContractPropsFor<
  TContract extends ComponentContract,
  TPlatform extends ComponentPlatform,
> = Omit<TContract["props"], keyof PlatformOwnProps<TContract, TPlatform>> &
  PlatformOwnProps<TContract, TPlatform>;

/** The TypeScript value of a contract prop, or `unknown` for the renderer-specific types (`node`, `style`). */
export type ContractPropertyValue<TProperty extends ContractProperty> =
  TProperty extends {
    readonly type: "enum";
    readonly values: readonly (infer TValue)[];
  }
    ? TValue
    : TProperty["type"] extends "boolean"
      ? boolean
      : TProperty["type"] extends "number"
        ? number
        : TProperty["type"] extends "string"
          ? string
          : TProperty["type"] extends "text"
            ? number | string
            : unknown;

type IsRequired<TProperty> = TProperty extends { readonly required: true }
  ? true
  : false;

type IsOptional<TProps, TName extends keyof TProps> =
  NoProps extends Pick<TProps, TName> ? true : false;

type SharedValue<
  TContract extends ComponentContract,
  TName extends string,
> = TName extends keyof TContract["props"]
  ? ContractPropertyValue<TContract["props"][TName]>
  : never;

/**
 * The values a prop takes on one platform: the platform's own values plus
 * the shared ones, so a shared value the platform forgot to restate still
 * counts.
 */
export type ContractPlatformValue<
  TContract extends ComponentContract,
  TPlatform extends ComponentPlatform,
  TName extends keyof ContractPropsFor<TContract, TPlatform> & string,
> =
  | ContractPropertyValue<ContractPropsFor<TContract, TPlatform>[TName]>
  | SharedValue<TContract, TName>;

type PropertyDrift<
  TName extends string,
  TProperty extends ContractProperty,
  TValue,
  TProps,
> = TName extends keyof TProps
  ? IsEqual<IsRequired<TProperty>, IsOptional<TProps, TName>> extends true
    ? `${TName}: required differs from the contract`
    : unknown extends TValue
      ? never
      : IsEqual<NonNullable<TProps[TName]>, TValue> extends true
        ? never
        : `${TName}: type or values differ from the contract`
  : `${TName}: missing from the component`;

type ContractKeys<
  TContract extends ComponentContract,
  TPlatform extends ComponentPlatform,
> = keyof ContractPropsFor<TContract, TPlatform> & string;

/**
 * Every way a renderer's props differ from a contract on one platform, as
 * readable strings; `never` when they match. An enum prop must take the shared
 * values plus the platform's own, and no others. Pass the component's props and
 * the host props it forwards (`TInherited`): a prop not in `TInherited` must
 * be in the contract. Defaults are not checked: types cannot see them.
 *
 * @example
 * expectTypeOf<
 *   ContractDrift<ButtonContract, "web", ButtonProps, ButtonHTMLAttributes<HTMLButtonElement>>
 * >().toEqualTypeOf<never>();
 */
export type ContractDrift<
  TContract extends ComponentContract,
  TPlatform extends ComponentPlatform,
  TProps,
  TInherited = NoProps,
> =
  | {
      [TName in ContractKeys<TContract, TPlatform>]: PropertyDrift<
        TName,
        ContractPropsFor<TContract, TPlatform>[TName],
        ContractPlatformValue<TContract, TPlatform, TName>,
        TProps
      >;
    }[ContractKeys<TContract, TPlatform>]
  | {
      [TName in Exclude<
        keyof TProps,
        keyof TInherited
      >]: TName extends ContractKeys<TContract, TPlatform>
        ? never
        : `${TName & string}: not in the contract`;
    }[Exclude<keyof TProps, keyof TInherited>];
