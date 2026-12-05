# @vllnt/ui-core

Platform-neutral design tokens and portable component contracts shared by the VLLNT UI web and React Native renderers.

## For AI agents

The installed package carries the docs for its own version. Start at `node_modules/@vllnt/ui-core/llms.txt`: it links the README, `tokens.json` and `component-contracts.json`.

## Install

```bash
pnpm add @vllnt/ui-core@canary
```

- `canary` is published with `@vllnt/ui-native` from every core or native change on `main`, as `<next>-canary.<run>.sha<commit>`. It is the supported install today.
- Stable releases are published from `ui-core-vX.Y.Z` tags by `native-release.yml`, with npm provenance, and move `latest`. Until the first one, `latest` points at an old name-reservation build: do not install it.

React Native apps install it with `@vllnt/ui-native`, which pins the exact core version it was built with. See [releasing](../../docs/RELEASING.md).

## Use

```ts
import {
  createNativeTheme,
  designTokens,
  type ButtonVariant,
} from "@vllnt/ui-core";

const theme = createNativeTheme("dark", {
  colors: { primary: "#f5f5f5" },
});
```

Exports include the authored token object, generated React Native-compatible themes, the component contracts with their types and validator, and renderer-neutral option unions (`ButtonVariant`, `ButtonSize`, and so on) derived from the contracts. The JSON contracts are also available from `@vllnt/ui-core/tokens.json` and `@vllnt/ui-core/contracts.json`.

A renderer that only needs the native themes can import `createNativeTheme`, `lightTheme`, `darkTheme` and their types from `@vllnt/ui-core/theme`. That entry loads the native tokens only, not the web tokens, contracts or Tamagui tables, which keeps bundles small in bundlers that do not tree-shake, such as Metro.

`packages/design/tokens.json` and `packages/design/component-contracts.json` are the authored sources. Run `pnpm -F @vllnt/design-source tokens:generate` after changing either file. Generated artifacts are committed and checked for drift in CI.

## Component contracts

`component-contracts.json` (also `componentContracts`) describes each component once, for every renderer. An agent can read it to learn what a component is for, which props it takes on each platform, and what it needs to be accessible. Its JSON Schema is `component-contracts.schema.json`; `validateComponentContracts(value)` checks the same rules with no dependency and returns a list of problems (empty when valid).

Contracts are keyed by kebab-case id. Each one has:

| Field | Required | What |
| --- | --- | --- |
| `name` | yes | The exported component name, such as `Button`. |
| `description` | yes | What the component is for and when to choose it. |
| `platforms` | yes | The supported renderers (`web`, `native`). Each may name the host props it forwards (`inherits`, in words) and its own `props`. |
| `props` | yes | Props every platform takes with the same name, type and values. |
| `states` | no | States the component draws differently, such as `disabled` or `pressed`, each with a `description`. |
| `accessibility` | no | The WAI-ARIA `role`, and `labels` it needs, each with `required` and a `description`. |
| `parts` | no | The pieces of a compound component, such as `CardHeader`, each with a `description`. |

A prop has a `type` (`boolean`, `enum`, `node`, `number`, `string`, `style` or `text`), a `description`, and optionally `required` (default `false`), a `default`, and, for `enum` only, its `values`. Variants and sizes are enum props named `variant` and `size`. A platform prop with a shared prop's name widens it: same type and default, every shared value plus its own (web Button adds the `icon-lg` size and the `unstyled` variant). The validator rejects a restated prop that drops a shared value or changes the type or default; the JSON Schema cannot express that rule, or the rule that an enum default is one of its values.

```json
"button": {
  "name": "Button",
  "description": "Triggers an action when pressed.",
  "platforms": {
    "web": { "props": { "asChild": { "type": "boolean", "default": false, "description": "Render the child element with the Button styles." } } },
    "native": { "props": { "children": { "type": "text", "required": true, "description": "The label text." } } }
  },
  "props": {
    "size": { "type": "enum", "values": ["default", "icon", "lg", "sm"], "default": "default", "description": "Height and padding." }
  },
  "accessibility": { "role": "button", "labels": { "name": { "required": true, "description": "The accessible name." } } }
}
```

Renderers prove they match with the `ContractDrift` type. It lists every mismatch as a readable string (`"size: type or values differ from the contract"`, `"loading: not in the contract"`) and is `never` when the props match. Web and native Button run it in a type test (`button.contract.test-d.ts` and `button.contract.test.ts`):

```ts
type Drift = ContractDrift<
  typeof componentContracts.components.button,
  "web",
  ButtonProps,
  ButtonHTMLAttributes<HTMLButtonElement> // forwarded host props
>;
const noDrift: [Drift] extends [never] ? true : Drift = true;
```

What the drift check does not cover:

- **Defaults.** Types cannot see a prop's default value, so `default` in a contract is documentation that review keeps true, not a checked fact.
- **Redeclared host attributes.** Props the renderer forwards (`TInherited`, such as `<button>` attributes on web) need no contract entry, so web may redeclare one, for example to narrow `type`, without the check noticing.

Button and Badge are full contracts. Both have a web drift check, and Button also has a native one. Card, Heading and Text list their portable options only, and have no drift check yet.
