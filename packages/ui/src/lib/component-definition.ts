import type {
  ComponentContract,
  ContractProperty,
  ContractPropertyValue,
  ContractPropsFor,
} from "@vllnt/ui-core";

/**
 * The component definition format. This file holds types and no runtime code, so nothing ships.
 *
 * A definition is `src/components/<level>/<id>/<id>.definition.ts`. It exports `definition`:
 * plain data (no functions), typed against the component's `@vllnt/ui-core` contract, so a
 * wrong prop or value is a type error. `scripts/generate-definitions.ts` writes the
 * component's stories, generated tests and docs page from it; see
 * `scripts/lib/definition-generator.ts`.
 */

type WebProps<TContract extends ComponentContract> = ContractPropsFor<
  TContract,
  "web"
>;

type WebPropertyMatching<TContract extends ComponentContract, TProperty> = {
  [TName in keyof WebProps<TContract>]: WebProps<TContract>[TName] extends TProperty
    ? TName
    : never;
}[keyof WebProps<TContract>] &
  string;

/** A native button, or one child element carrying the same props and its own semantics. */
type DefinitionButtonRoot = {
  readonly disabled: "forward";
  readonly form: {
    readonly attributes: readonly ["form", "name", "value"];
    /** The default for a renderer-created button. */
    readonly defaultType: "button";
    readonly type: "type";
  };
  readonly keyboard: "native";
  readonly slot: {
    /** Authored child attributes win over forwarded values, including during host updates. */
    readonly attributePrecedence: "child";
    readonly prop: "asChild";
    readonly targets: {
      readonly solid: "child-element";
      readonly svelte: "snippet-with-root-props";
      readonly vue: "default-slot-vnode";
      readonly wc: "light-dom-element";
    };
  };
  readonly tag: "button";
  readonly targets: {
    readonly solid: "direct-button";
    readonly svelte: "direct-button";
    readonly vue: "direct-button";
    readonly wc: {
      readonly attributes: {
        readonly disabled: "presence";
        /**
         * The named attributes copied to the root. The host keeps its own copy, so an edit or removal through any API
         * updates the root. The native button inputs, `title` and the ARIA names that describe or name the control are
         * listed. Every other attribute, including `id`, `slot`, `part`, `exportparts`, `hidden`, `role`, `tabindex`,
         * `data-*` and the structural `aria-live`, `aria-atomic`, `aria-relevant`, `aria-busy`, `aria-owns`,
         * `aria-activedescendant` and `aria-flowto`, stays on the host.
         */
        readonly mirror: readonly [
          "disabled",
          "type",
          "form",
          "name",
          "value",
          "title",
          "popovertarget",
          "popovertargetaction",
          "commandfor",
          "command",
          "formaction",
          "formmethod",
          "formenctype",
          "formnovalidate",
          "formtarget",
          "autofocus",
          "aria-label",
          "aria-labelledby",
          "aria-describedby",
          "aria-description",
          "aria-pressed",
          "aria-expanded",
          "aria-haspopup",
          "aria-controls",
          "aria-current",
          "aria-disabled",
          "aria-hidden",
          "aria-keyshortcuts",
          "aria-roledescription",
          "aria-details",
        ];
        /** Remove the forwarded value without clearing authored child attributes or the owned type default. */
        readonly mirroredRemoval: "clear-mirror";
        /** Observe every mirrored name, so each addition, change and removal reaches the root in the same task. */
        readonly observe: "observed-attributes";
      };
      readonly click: {
        /** Let the root's native click bubble through the host without redispatch. */
        readonly dispatch: "native-bubble-only";
        /** Forward host.click() to the effective root's click() once. */
        readonly hostClick: "forward-to-root-once";
        /** A disabled effective root suppresses host.click(), including in a disabled fieldset. */
        readonly whenDisabled: "no-op";
      };
      readonly host: "non-interactive";
      /** The light-DOM root owns form association, the role and the focus stop. */
      readonly root: "light-dom-button";
    };
  };
  /** Bypass the recipe and use the caller's classes. */
  readonly unstyled: "unstyled";
};

/** The DOM shape a generated web renderer can draw from plain data. */
export type DefinitionWebRender<
  TWhen extends string = string,
  TLevel extends string = string,
> = {
  readonly content: "children";
  readonly leading?: {
    readonly attrs: {
      readonly "aria-hidden": "true";
      readonly [attribute: `data-${string}`]: string;
    };
    readonly style: "statusDot";
    readonly tag: "span";
    readonly when: TWhen;
  };
  readonly root:
    | "span"
    | DefinitionButtonRoot
    | { readonly headingLevel: TLevel };
};

/** Story and case args take contract values, text children, and the inherited className. */
export type DefinitionArguments<TContract extends ComponentContract> = {
  readonly [TName in keyof WebProps<TContract>]?: WebProps<TContract>[TName] extends ContractProperty
    ? ContractPropertyValue<WebProps<TContract>[TName]>
    : never;
} & { readonly children?: string; readonly className?: string };

/** One component drawn inside a story's row. */
export type DefinitionRowItem<TArguments> = {
  /** Props for this item, on top of the story args. Key order is attribute order. */
  readonly args: TArguments;
  /** Draws the item inside a sentence: the text before it and the text after it. */
  readonly sentence?: readonly [string, string];
};

/** One Storybook story. */
export type DefinitionStory<TArguments> = {
  readonly args?: TArguments;
  /**
   * The story's export name. The story id is `<title>--<name in kebab case>`, and Visual Diff
   * keys its shots by that id, so renaming a story starts it over in Visual Diff.
   */
  readonly name: string;
  /** Draws the component once per item instead of once with the args. */
  readonly row?: readonly DefinitionRowItem<TArguments>[];
  /** Renders the items vertically. Defaults to a wrapping row. */
  readonly rowLayout?: "stack";
};

/** A regression test, as data: render the component with `args`, then check its root element. */
export type DefinitionCase<TArguments> = {
  readonly args: TArguments;
  readonly expect: {
    /** Classes the root must have. */
    readonly classes?: readonly string[];
    /** CSS selectors that must match an element inside the root. */
    readonly contains?: readonly string[];
    /** Classes the root must not have. */
    readonly withoutClasses?: readonly string[];
    /** CSS selectors that must match nothing inside the root. */
    readonly withoutSelectors?: readonly string[];
  };
  /** The test name: the behaviour, in words. */
  readonly name: string;
};

/** The explanation of one prop on the docs page. Enum props get a values table built from the contract. */
export type DefinitionPropertyDocumentation = {
  /**
   * The value an enum prop takes when left out, for a prop whose contract has no fixed default
   * because other props change it (Badge `variant` without a status `tone`). Marks that row as
   * the default; explain the exception in `text`.
   */
  readonly default?: string;
  /** Enum values in table order. Leave it out for the contract order; when set, list each value once. */
  readonly order?: readonly string[];
  readonly prop: string;
  /** Canvases shown after the text. */
  readonly stories?: readonly string[];
  /** Markdown paragraphs after the table. */
  readonly text?: readonly string[];
  /** What each value does, by value. Adds a description column to the values table. */
  readonly values?: Readonly<Record<string, string>>;
};

/** The hand-written parts of the docs page. Everything else comes from the contract and the stories. */
export type DefinitionDocumentation = {
  /** One section per prop, in page order. */
  readonly props: readonly DefinitionPropertyDocumentation[];
  /** Closing `##` sections, such as the design tool mapping. */
  readonly sections?: readonly {
    readonly heading: string;
    readonly text: readonly string[];
  }[];
  /** Usage examples, in order: lead text, a code sample and the story that draws it. */
  readonly usage: readonly {
    readonly code: string;
    readonly story: string;
    readonly text?: string;
  }[];
};

/** One component, described once. See the file header. */
export type ComponentDefinition<
  TContract extends ComponentContract = ComponentContract,
> = {
  /** Args every story starts from. */
  readonly args?: DefinitionArguments<TContract>;
  readonly cases?: readonly DefinitionCase<DefinitionArguments<TContract>>[];
  /** The component's entry in `componentContracts`: name, description and props. */
  readonly contract: TContract;
  readonly docs: DefinitionDocumentation;
  /** In page and sidebar order. The first one is the primary story. */
  readonly stories: readonly DefinitionStory<DefinitionArguments<TContract>>[];
  /** The Storybook title, such as `Core/Badge`. The first part of every story id. */
  readonly title: string;
  /** Opts in to generated web renderers with a build-time recipe binding. */
  readonly webRender?: DefinitionWebRender<
    WebPropertyMatching<TContract, { readonly type: "boolean" }>,
    WebPropertyMatching<
      TContract,
      { readonly type: "enum"; readonly values: readonly number[] }
    >
  >;
};
