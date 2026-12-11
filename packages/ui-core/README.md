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

## Agent UI streams

`@vllnt/ui-core/agent` exports the renderer-neutral `AgentUiEventV1` wire union, `AgentUiSnapshot`, and a pure reducer. It ships separate JavaScript and declarations with zero runtime dependencies.

```ts
import {
  createAgentUiSnapshot,
  reduceAgentUiEvent,
  type AgentUiEventV1,
} from "@vllnt/ui-core/agent";

const event: AgentUiEventV1 = {
  version: 1,
  streamId: "conversation-42",
  seq: 1,
  type: "message.start",
  messageId: "answer-1",
  role: "assistant",
};
const firstFrame = reduceAgentUiEvent(
  createAgentUiSnapshot(event.streamId),
  event,
);
```

Keep one snapshot and one contiguous sequence per logical stream, across messages and runs. The first event has sequence 1. A replay uses the original sequence numbers. A cursor already applied returns the same snapshot. A gap, stream mismatch, or illegal transition returns a problem and the prior snapshot, ready to retry from `lastSeq`. If the source lacks stable replay identity, rehydrate on reconnect or keep the adapter's cursor and checkpoint.

Validate incoming payloads as plain JSON and reject unknown wire versions and event kinds at the application or adapter boundary before calling the typed reducer. Keep credentials and provider-only data out of recordings. Treat event payloads and snapshots as immutable so the reducer can share unchanged references. Wire version `1` is independent of package semver. Additions that V1 readers can safely ignore can be optional fields. An incompatible shape or required event kind needs a new wire version.

- **Messages and parts.** `message.start` opens a message. Text and reasoning have separate start, delta and finish events. Sources append with `source.add`. Parts keep their first-arrival order and their own IDs within each message. A later `message.start` with the same ID and role can reopen a completed message and append fresh parts.
- **Tools.** Use a stream-wide call ID. Keep raw argument deltas as text and put validated input in `tool.args.ready`, which can arrive without prior deltas. Preliminary results can be replaced by later results. A normal message finish settles text and reasoning and allows updates to existing tools. A tool failure stays local. An abort or fatal error settles pending work and retains received text, arguments and final results. An `error` with a message ID targets that message. Without an ID, it settles active work across the stream.
- **Shared state.** `state.snapshot` replaces the current JSON document. `state.patch` applies the six JSON Patch operations in order using JSON Pointers. If any operation fails, the document and cursor stay at the previous frame. A patch may replace the root and must leave a JSON document there. [RFC 6901](https://www.rfc-editor.org/rfc/rfc6901) · [RFC 6902](https://www.rfc-editor.org/rfc/rfc6902)
- **Interrupts.** Each prompt can offer approve, deny, edit, retry or cancel. Interrupts stay pending across message and run completion. The host validates and deduplicates decisions and emits an acknowledged `resume` for the matching interrupt ID. The snapshot retains the decision on that interrupt. A retry uses fresh call and interrupt IDs.

### Mapping upstream events

Use one authoritative projection per conversation. AI SDK chunks preserve original deltas and supplied IDs. When projecting `UIMessage` parts, key text and reasoning by message ID and part position within that revision, and tools by call ID. Rehydrate for edits, regeneration and other non-prefix changes. A parts snapshot can carry parsed partial arguments, while the original bytes come from chunks. On a continuation that reuses a message ID, keep its prior parts and use fresh part IDs.

| V1 events | AI SDK UI chunks and parts | AG-UI events and inputs |
| --- | --- | --- |
| `message.start`, `message.finish` | `start`, `finish`, `abort` and observed chat status. Use `UIMessage.id` and `role` for history. | Text message boundaries can bracket a standalone message or a part of a composed message. Finish at the known message boundary or run end. Seed history from `MessagesSnapshotEvent`. |
| `text.*`, `reasoning.*` | `text-start/delta/end` and `reasoning-start/delta/end` share chunk IDs. The corresponding UI parts carry accumulated text and state. | `TextMessageStart/Content/EndEvent` and `ReasoningMessageStart/Content/EndEvent`. Expand chunk shorthand using the active ID. Give standalone reasoning its own ID. |
| `source.add` | `source-url` / `source-document` and their UI parts. Validate URLs before linking. | Use an explicit app convention such as a `CustomEvent`. |
| `tool.start`, `tool.args.*` | `tool-input-start/delta/available` map to static `tool-${name}` or `dynamic-tool` parts. Keep `toolCallId`, raw deltas and `inputEncoding` when supplied. | `ToolCallStart/Args/EndEvent`. Expand chunk shorthand and parse/validate the buffered input at the end. Resolve `parentMessageId` once or open a tool-only message. |
| `tool.result`, `tool.error`, `tool.denied` | `tool-output-available` (including `preliminary`), `tool-input-error`, `tool-output-error` and `tool-output-denied`. During hydration, a known tool part can supply a start. | `ToolCallResultEvent.content` keyed by `toolCallId`. Use `ToolMessage.error` when hydrating failure and an app convention for live errors or denials. |
| `state.snapshot`, `state.patch` | App-defined `data-*` chunks and parts. Consume each update once. Transient chunks may be absent from message snapshots. | `StateSnapshotEvent.snapshot` and `StateDeltaEvent.delta`. |
| `interrupt`, `resume` | `tool-approval-request` and `tool-approval-response`, or `approval-requested` / `approval-responded` parts. Pair by approval ID. App commands and acknowledgements can support edit and retry. | Map each interrupt in the run-finished outcome. A subsequent `RunStartedEvent.input` can echo accepted `RunAgentInput.resume` entries. Map acknowledged cancellations to `cancel`. |
| `error` | `error.errorText` from a chunk or the chat error in snapshot mode. | `RunErrorEvent.message` and `code`. Successful or cancelled run outcomes supply a terminal boundary. |

Cited upstream shapes were checked against AI SDK 7.1.4, React bindings 4.0.200, and AG-UI Core 1.0.5. [AI SDK declarations](https://unpkg.com/ai@7.1.4/dist/index-Bczx81p2.d.ts) · [React bindings](https://unpkg.com/@ai-sdk/react@4.0.200/dist/index.d.ts) · [AG-UI declarations](https://unpkg.com/@ag-ui/core@1.0.5/dist/version-DEKfpZNa.d.ts)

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
