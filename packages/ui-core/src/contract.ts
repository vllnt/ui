import { type InputIntentName, inputIntents } from "./intents";
import {
  type ComponentPlatform,
  componentPlatforms,
  isComponentPlatform,
} from "./platform";
import { received, shortened } from "./received";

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

const ROOT_KEYS = ["$schema", "components", "version"] as const;

const CONTRACT_KEYS = [
  "accessibility",
  "description",
  "intents",
  "name",
  "parts",
  "platforms",
  "props",
  "states",
] as const;

const PROPERTY_KEYS = [
  "default",
  "description",
  "required",
  "type",
  "values",
] as const;

const PLATFORM_KEYS = ["inherits", "props"] as const;

const ACCESSIBILITY_KEYS = ["labels", "role"] as const;

const platformNames = componentPlatforms.join(", ");

const intentNames = inputIntents.join(", ");

const knownIntents: ReadonlySet<unknown> = new Set(inputIntents);

/** `a`, `a and b` or `a, b and c`, for a list of names in a sentence. */
const joinAnd = (names: readonly string[]): string =>
  names.length < 2
    ? names.join("")
    : `${names.slice(0, -1).join(", ")} and ${names.slice(-1).join("")}`;

/** The path to `name` under `path`, with a long name cut, so a key of any length cannot flood every message below it. */
const child = (path: string, name: string): string =>
  `${path}.${shortened(name)}`;

/** One problem: the path, what it received, then `;` and the next step. */
const problem = (path: string, value: unknown, nextStep: string): string =>
  `${path} is ${received(value)}; ${nextStep}`;

const checkText = (value: unknown, path: string): string[] =>
  isText(value) ? [] : [problem(path, value, "use text that is not blank.")];

/** Problems with the keys of `value`: each key that is not in `allowed`. */
function checkKeys(
  value: Shape,
  path: string,
  allowed: readonly string[],
): string[] {
  return Object.keys(value)
    .filter((key) => !allowed.includes(key))
    .map(
      (key) =>
        `${child(path, key)} is not a contract field; remove it, or use one of ${allowed.join(", ")}.`,
    );
}

/** Problems with a `{ name: { description } }` map, such as parts or states; `fields` are the entries' other fields. */
function checkDescribed(
  value: unknown,
  path: string,
  fields: readonly string[] = [],
): string[] {
  const entryFields = ["description", ...fields];
  if (!isShape(value)) {
    return [
      problem(
        path,
        value,
        `use an object that maps each name to an object with ${joinAnd(entryFields)}.`,
      ),
    ];
  }
  return Object.entries(value).flatMap(([name, entry]) => {
    const at = child(path, name);
    if (!isShape(entry)) {
      return [
        problem(at, entry, `use an object with ${joinAnd(entryFields)}.`),
      ];
    }
    return [
      ...checkKeys(entry, at, entryFields),
      ...checkText(entry.description, `${at}.description`),
    ];
  });
}

/** Problems with the items of an enum's `values`: a blank or repeated one. */
function checkEnumValues(values: readonly unknown[], path: string): string[] {
  return values.flatMap((value, index) => {
    const at = `${path}[${String(index)}]`;
    if (typeof value !== "number" && !isText(value)) {
      return [problem(at, value, "use a number or text that is not blank.")];
    }
    return values.indexOf(value) === index
      ? []
      : [
          `${at} is ${received(value)}, which an earlier value already lists; remove it.`,
        ];
  });
}

function checkValues(property: Shape, path: string): string[] {
  const { type, values } = property;
  const at = `${path}.values`;
  if (type !== "enum") {
    return "values" in property
      ? [
          problem(
            at,
            values,
            "remove it, because only an enum prop has values.",
          ),
        ]
      : [];
  }
  if (!Array.isArray(values) || values.length === 0) {
    return [
      problem(
        at,
        values,
        "use a list of one or more numbers or text that is not blank.",
      ),
    ];
  }
  return checkEnumValues(values, at);
}

function checkDefault(property: Shape, path: string): string[] {
  if (!("default" in property)) return [];
  const { default: value, required, type, values } = property;
  const at = `${path}.default`;
  if (!isContractValue(value)) {
    return [problem(at, value, "use a boolean, number or string.")];
  }
  if (required === true) {
    return [
      `${at} is ${received(value)} on a required prop; remove the default, or remove required.`,
    ];
  }
  if (type === "enum" && Array.isArray(values) && !values.includes(value)) {
    return [
      problem(
        at,
        value,
        `use one of ${values.map((item) => received(item)).join(", ")}.`,
      ),
    ];
  }
  return [];
}

function checkProperty(property: unknown, path: string): string[] {
  if (!isShape(property)) {
    return [
      problem(path, property, "use an object with description and type."),
    ];
  }
  return [
    ...checkKeys(property, path, PROPERTY_KEYS),
    ...checkText(property.description, `${path}.description`),
    ...(knownPropertyTypes.has(property.type)
      ? []
      : [
          problem(
            `${path}.type`,
            property.type,
            `use one of ${contractPropertyTypes.join(", ")}.`,
          ),
        ]),
    ...("required" in property && typeof property.required !== "boolean"
      ? [problem(`${path}.required`, property.required, "use true or false.")]
      : []),
    ...checkValues(property, path),
    ...checkDefault(property, path),
  ];
}

function checkProps(props: unknown, path: string): string[] {
  if (!isShape(props)) {
    return [
      problem(
        path,
        props,
        "use an object that maps each prop name to its definition.",
      ),
    ];
  }
  return Object.entries(props).flatMap(([name, property]) =>
    checkProperty(property, child(path, name)),
  );
}

function checkRestatedDefault(
  base: Shape,
  property: Shape,
  path: string,
): string[] {
  if (base.default === property.default) return [];
  const at = `${path}.default`;
  return base.default === undefined
    ? [
        problem(
          at,
          property.default,
          "remove it, because the shared prop has no default.",
        ),
      ]
    : [
        problem(
          at,
          property.default,
          `use ${received(base.default)}, the default of the shared prop.`,
        ),
      ];
}

/** A platform prop that restates a shared prop widens it and nothing else: same type, every shared value, same default. */
function checkRestated(base: Shape, property: Shape, path: string): string[] {
  if (base.type !== property.type) {
    return [
      problem(
        `${path}.type`,
        property.type,
        `use ${received(base.type)}, the type of the shared prop.`,
      ),
    ];
  }
  const own = Array.isArray(property.values) ? property.values : [];
  const missing = (Array.isArray(base.values) ? base.values : []).filter(
    (value) => !own.includes(value),
  );
  return [
    ...(missing.length > 0
      ? [
          problem(
            `${path}.values`,
            property.values,
            `use a list that includes the shared value${missing.length === 1 ? "" : "s"} ${missing.map((value) => received(value)).join(", ")}.`,
          ),
        ]
      : []),
    ...checkRestatedDefault(base, property, path),
  ];
}

function restatedProps(shared: Shape, own: Shape, path: string): string[] {
  return Object.entries(own).flatMap(([name, property]) => {
    const base = shared[name];
    return isShape(property) && isShape(base)
      ? checkRestated(base, property, child(`${path}.props`, name))
      : [];
  });
}

/** Problems with one platform entry; `shared` holds the contract's props, which the entry may restate. */
function checkPlatform(
  platform: string,
  entry: unknown,
  at: { path: string; shared: Shape },
): string[] {
  const { path, shared } = at;
  if (!isComponentPlatform(platform)) {
    return [`${path} is not a platform; use one of ${platformNames}.`];
  }
  if (!isShape(entry)) {
    return [problem(path, entry, "use an object with inherits or props.")];
  }
  return [
    ...checkKeys(entry, path, PLATFORM_KEYS),
    ...("inherits" in entry
      ? checkText(entry.inherits, `${path}.inherits`)
      : []),
    ...("props" in entry ? checkProps(entry.props, `${path}.props`) : []),
    ...(isShape(entry.props) ? restatedProps(shared, entry.props, path) : []),
  ];
}

function checkPlatforms(contract: Shape, path: string): string[] {
  const { platforms, props } = contract;
  if (!isShape(platforms)) {
    return [
      problem(
        path,
        platforms,
        `use an object keyed by platform, one of ${platformNames}.`,
      ),
    ];
  }
  if (Object.keys(platforms).length === 0) {
    return [
      `${path} is an object with no platforms; add one of ${platformNames}.`,
    ];
  }
  const shared = isShape(props) ? props : {};
  return Object.entries(platforms).flatMap(([platform, entry]) =>
    checkPlatform(platform, entry, { path: child(path, platform), shared }),
  );
}

function checkAccessibility(value: unknown, path: string): string[] {
  if (!isShape(value))
    return [problem(path, value, "use an object with role.")];
  const { labels, role } = value;
  return [
    ...checkKeys(value, path, ACCESSIBILITY_KEYS),
    ...checkText(role, `${path}.role`),
    ...("labels" in value
      ? checkDescribed(labels, `${path}.labels`, ["required"])
      : []),
    ...Object.entries(isShape(labels) ? labels : {}).flatMap(([name, label]) =>
      isShape(label) && typeof label.required !== "boolean"
        ? [
            problem(
              `${child(`${path}.labels`, name)}.required`,
              label.required,
              "use true or false.",
            ),
          ]
        : [],
    ),
  ];
}

function checkIntents(intents: unknown, path: string): string[] {
  if (!Array.isArray(intents) || intents.length === 0) {
    return [
      problem(path, intents, `use a list of unique names from ${intentNames}.`),
    ];
  }
  return intents.flatMap((name, index) => {
    const at = `${path}[${String(index)}]`;
    if (!knownIntents.has(name)) {
      return [problem(at, name, `use one of ${intentNames}.`)];
    }
    return intents.indexOf(name) === index
      ? []
      : [
          `${at} is ${received(name)}, which an earlier intent already lists; remove it.`,
        ];
  });
}

function checkContract(contract: unknown, path: string): string[] {
  if (!isShape(contract)) {
    return [
      problem(
        path,
        contract,
        `use an object with ${joinAnd(["description", "name", "platforms", "props"])}.`,
      ),
    ];
  }
  return [
    ...checkKeys(contract, path, CONTRACT_KEYS),
    ...checkText(contract.name, `${path}.name`),
    ...checkText(contract.description, `${path}.description`),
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

function checkComponents(components: unknown): string[] {
  if (!isShape(components)) {
    return [
      problem(
        "contracts.components",
        components,
        "use an object with one contract per kebab-case component id.",
      ),
    ];
  }
  return Object.entries(components).flatMap(([id, contract]) => {
    const at = child("components", id);
    return [
      ...(/^[a-z][a-z0-9-]*$/.test(id)
        ? []
        : [
            `${at} is not a kebab-case id; use lowercase words joined by hyphens, such as button-group.`,
          ]),
      ...checkContract(contract, at),
    ];
  });
}

/**
 * Checks a parsed `component-contracts.json` against the contract format.
 * Needs no dependency, so agents and scripts can run it on contracts they
 * read or write.
 *
 * @param value - The parsed JSON.
 * @returns Every problem as a sentence that names its path, what it received and what to use next; empty when valid.
 * @example
 * validateComponentContracts(JSON.parse(source)); // [] when valid
 * validateComponentContracts({ components: {}, version: "1" }); // ['contracts.version is "1"; use a semver version such as 1.0.0.']
 */
export function validateComponentContracts(value: unknown): string[] {
  if (!isShape(value)) {
    return [
      problem("contracts", value, "use an object with components and version."),
    ];
  }
  const { components, version } = value;
  return [
    ...checkKeys(value, "contracts", ROOT_KEYS),
    ...(typeof version === "string" && /^\d+\.\d+\.\d+$/.test(version)
      ? []
      : [
          problem(
            "contracts.version",
            version,
            "use a semver version such as 1.0.0.",
          ),
        ]),
    ...checkComponents(components),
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
