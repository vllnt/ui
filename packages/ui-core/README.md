# @vllnt/ui-core

Platform-neutral design tokens and portable component contracts shared by the VLLNT UI web and React Native renderers.

## For AI agents

The installed package carries the docs for its own version. Start at `node_modules/@vllnt/ui-core/llms.txt`: it links the README, `tokens.json` and `component-contracts.json`.

## Install

```bash
pnpm add @vllnt/ui-core
```

- `latest` is the stable release. It is published from `ui-core-vX.Y.Z` tags by `native-release.yml`, with npm provenance, and a plain `pnpm add` installs it.
- `canary` is the preview channel: it is published with `@vllnt/ui-native` from every core or native change on `main`, as `<next>-canary.<run>.sha<commit>`, ahead of the next stable release. Install it with `pnpm add @vllnt/ui-core@canary`.

React Native apps install it with `@vllnt/ui-native` (`pnpm add @vllnt/ui-core @vllnt/ui-native`), which pins the exact core version it was built with. See [releasing](../../docs/RELEASING.md).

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

Exports include the authored token object, generated React Native-compatible themes, the component contracts with their types and validator, and renderer-neutral option unions (`ButtonVariant`, `ButtonSize`, and so on) derived from the contracts. The JSON files are also available from `@vllnt/ui-core/tokens.json`, `@vllnt/ui-core/tokens.schema.json`, `@vllnt/ui-core/contracts.json` and `@vllnt/ui-core/contracts.schema.json`, and `@vllnt/ui-core/package.json` gives the installed version.

The `glass` override tunes the glass material. Name the tokens to change; the rest keep their generated value. `glass.solid` tunes the opaque fallback on its own:

```ts
const theme = createNativeTheme("light", {
  glass: { tint: { top: "#ffffffcc" }, solid: { hairline: "#d4d4d4" } },
});
```

`Material` (`"glass" | "solid"`) is the type of the `material` prop on every glass-capable component. A type test locks it to the `material` values of the `glass-card` and `glass-panel` contracts, so web and native read one definition. `@vllnt/ui-native` imports it from here. `@vllnt/ui` lists this package as a development dependency only, so its published types keep a copy of the union that a type test locks to this one.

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
- **Tools.** Use a stream-wide call ID. Keep raw argument deltas as text and put validated input in `tool.args.ready`, which can arrive without prior deltas. An input-stage `tool.error` can carry `failedInput` separately. Preliminary results can be replaced by later results. A normal message finish settles text and reasoning and allows updates to existing tools. A tool failure stays local. An abort or fatal error settles pending work, including tools still pending after message completion, and retains received text, arguments and final results. An `error` with a message ID targets that message. Without an ID, it settles active work across the stream.
- **Shared state.** `state.snapshot` replaces the current JSON document. `state.patch` applies the six JSON Patch operations in order using JSON Pointers. If any operation fails, the document and cursor stay at the previous frame. A patch may replace the root and must leave a JSON document there. [RFC 6901](https://www.rfc-editor.org/rfc/rfc6901) · [RFC 6902](https://www.rfc-editor.org/rfc/rfc6902)
- **Interrupts.** Each prompt can offer approve, deny, edit, retry or cancel. Interrupts stay pending across message and run completion, including an abort. The host validates and deduplicates decisions. Emit `resume` once the host confirms the interrupt ID and decision. Hydrate a settled interrupt only from a host-confirmed snapshot. The snapshot retains the decision, including an optional approval reason. A retry uses fresh call and interrupt IDs.

### Mapping upstream events

Use one authoritative projection per conversation. AI SDK chunks preserve original deltas and supplied IDs. When hydrating `UIMessage` parts, use `ReasoningUIPart.id` when supplied. Key text and reasoning parts without an ID by message ID and a revision-local part index. Key tools by call ID. An `input-streaming` tool part may provide parsed partial arguments, `rawInput` and `inputEncoding`. Use the raw input and encoding when available. A snapshot cannot recover the original delta boundaries. Rehydrate for edits, regeneration and other non-prefix changes. On a continuation that reuses a message ID, keep its prior parts and use fresh part IDs.

| V1 events | AI SDK UI chunks and parts | AG-UI events and inputs |
| --- | --- | --- |
| `message.start`, `message.finish` | `start`, `finish`, `abort` and observed chat status. Use `UIMessage.id` and `role` for history. | Text message boundaries can bracket a standalone message or a part of a composed message. Finish at the known message boundary or run end. Seed history from `MessagesSnapshotEvent`. |
| `text.*`, `reasoning.*` | `text-start/delta/end` and `reasoning-start/delta/end` share chunk IDs. The corresponding UI parts carry accumulated text and state. | `TextMessageStart/Content/EndEvent` and `ReasoningMessageStart/Content/EndEvent`. Expand chunk shorthand using the active ID. Give standalone reasoning its own ID. |
| `source.add` | `source-url` / `source-document` and their UI parts. URL sources may omit `title`. Document sources can retain `filename`. Validate URLs before linking. | Use an explicit app convention such as a `CustomEvent`. |
| `tool.start`, `tool.args.*` | `tool-input-start/delta/available` map to static `tool-${name}` or `dynamic-tool` parts. Keep `toolCallId`, raw deltas and `inputEncoding` when supplied. | `ToolCallStart/Args/EndEvent`. Expand chunk shorthand and parse/validate the buffered input at the end. Resolve `parentMessageId` once or open a tool-only message. |
| `tool.result`, `tool.error`, `tool.denied` | `tool-output-available` (including `preliminary`), `tool-input-error`, `tool-output-error` and `tool-output-denied`. Map JSON `tool-input-error.input` to `failedInput` on an input-stage `tool.error`. During hydration, a known tool part can supply a start. | `ToolCallResultEvent.content` keyed by `toolCallId`. Use `ToolMessage.error` when hydrating failure and an app convention for live errors or denials. |
| `state.snapshot`, `state.patch` | App-defined `data-*` chunks and parts. Consume each update once. Transient chunks may be absent from message snapshots. | `StateSnapshotEvent.snapshot` and `StateDeltaEvent.delta`. |
| `interrupt`, `resume` | Pair `tool-approval-request` and `tool-approval-response` chunks by approval ID. `approval-requested` and `approval-responded` are tool-part states. `addToolApprovalResponse` sets `approval-responded` locally before sending a request, so keep the interrupt pending until the host confirms the ID and decision. | Map each interrupt in the run-finished outcome. `RunStartedEvent.input` echoes the request, including any `RunAgentInput.resume` entries. Wait for host confirmation of the ID and decision. Map acknowledged cancellations to `cancel`. |
| `error` | `error.errorText` from a chunk or the chat error in snapshot mode. | `RunErrorEvent.message` and `code`. Successful or cancelled run outcomes supply a terminal boundary. |

For `text-end.citations`, project each validated citation source to `source.add` and deduplicate by source ID within the message. V1 keeps the reference for a source list. Keep citation offsets and excerpts in the host when the UI needs inline attribution.

Cited upstream shapes were checked against AI SDK 7.1.4, React bindings 4.0.200, AI SDK Provider 4.0.40, and AG-UI Core 1.0.5. [AI SDK declarations](https://unpkg.com/ai@7.1.4/dist/index-Bczx81p2.d.ts) · [React bindings](https://unpkg.com/@ai-sdk/react@4.0.200/dist/index.d.ts) · [AI SDK Provider](https://unpkg.com/@ai-sdk/provider@4.0.40/dist/index.d.ts) · [AG-UI declarations](https://unpkg.com/@ag-ui/core@1.0.5/dist/version-DEKfpZNa.d.ts)

## Spatial input and layout

Four subpaths hold the plain-data parts of spatial work. All have zero dependencies and load no renderer or 3D engine. A bundle that does not import them never loads them.

- `@vllnt/ui-core/spatial` — intents, a gesture map, a voice matcher and ring layout. It re-exports the two small subpaths below, so existing imports keep working.
- `@vllnt/ui-core/ring` — the ring layout alone: `polarAngles`, `polarRadius` and `MAX_ITEMS_PER_RING`.
- `@vllnt/ui-core/intent-target` — `normalizeIntentTarget` alone.
- `@vllnt/ui-core/scene` — the scene description an agent sends, with its validator.

Import `ring` or `intent-target` when you place items or compare labels but never match speech. Metro does not tree-shake, so it loads every file an entry imports, and `spatial` pulls in the voice matcher and the intent provider too.

```ts
import {
  gestureToIntent,
  matchVoiceIntent,
  normalizeIntentTarget,
  polarAngles,
  polarRadius,
} from "@vllnt/ui-core/spatial";

matchVoiceIntent("Select Copy."); // { intent: "activate", source: "voice", target: "copy" }
matchVoiceIntent("go to the next item"); // undefined
gestureToIntent({ kind: "pinch", phase: "end" }); // { intent: "activate", source: "gesture" }
normalizeIntentTarget("Don’t save"); // "don't save"

const angles = polarAngles({ count: 6 }); // [0, 60, 120, 180, 240, 300]
const radius = polarRadius({ count: 6, targetMin: 44, gap: 8 }); // about 52
```

- **Intents.** `activate`, `dismiss`, `next` and `previous`, from an `agent`, a `gesture` or a `voice`. Each runs the same action as a key. `intentKeys` lists those keys, and `inputIntents` lists the four names; the root entry exports `inputIntents` too, so a tool that checks a contract's `intents` does not load `./spatial`.
- **Fails closed.** A gesture counts when it ends, never while it starts, moves or cancels. A voice phrase must match the whole utterance. Anything else gives `undefined`. `createManualIntentProvider` sends intents from tests, demos and agents.
- **One form for targets.** `normalizeIntentTarget` turns a label, a spoken target, a gesture target or an agent target into one form: lowercase, words only, `’` read as `'`. Compare targets only after it. A voice target such as "select next" keeps `"next"` as a target, so it is an `activate` on the item named "next".
- **Ring layout.** `polarAngles` places items clockwise from the top. `polarRadius` gives the smallest radius that keeps round items `targetMin + gap` apart, centre to centre, so a circle of that size around each item never touches the next one. `targetMin` is a finite number of 0 or more. A ring holds at most `MAX_ITEMS_PER_RING` (8). Bad input, a `startAngle` that is not finite included, throws a `RangeError` that names the field, the value it received and what to use, for example `polarAngles input.sweep is 0; use a number from -360 to 360 other than 0.`

```ts
import { depthOffset, sortByDepth, validateSceneSpec } from "@vllnt/ui-core/scene";

validateSceneSpec(snapshot.state); // [] when valid
```

- **Scenes.** `SceneSpec` is plain JSON, so an agent stream carries it in `state.snapshot` and `state.patch`. `validateSceneSpec(snapshot.state)` returns one sentence per problem that names the path, the value it received and what to use, for example `nodes[0].kind is "window"; use one of hud, label, panel.` It rejects unknown keys, repeated ids, repeated intents and arrays with holes. `depthOffset` turns a depth step into metres and `sortByDepth` orders items back to front.

## List helpers

`@vllnt/ui-core/list` holds two pure helpers for a rendered list, with zero dependencies and no renderer. A bundle that does not import it never loads it.

```ts
import { keyByOccurrence, rovingTarget } from "@vllnt/ui-core/list";

keyByOccurrence(["Tax", "Tip", "Tax"], (label) => label).map(({ key }) => key); // ["Tax-0", "Tip-0", "Tax-1"]
rovingTarget({ current: 2, enabled: [true, true, true], key: "ArrowRight", loop: true }); // 0
```

- **Keys without ids.** `keyByOccurrence` keys items that have no id and may repeat. An equal item keeps its key when other items are inserted or removed around it.
- **Roving focus.** `rovingTarget` returns the index a key press moves focus to. When the key applies but focus stays, such as ArrowDown on the last item without `loop`, it returns `current`, so the caller still calls `preventDefault`. It returns `undefined` only when the key does not apply. Arrows count the enabled items and the focused one. The arrow keys are those of the `next` and `previous` intents; `orientation` limits them to one axis. Home and End jump to the first and last enabled item, also from a disabled focused item. With `pageStep`, PageUp and PageDown skip that many items and stop at the ends; a `pageStep` that is not a positive integer throws a `RangeError`. The caller reads modifier keys and `defaultPrevented` first, and moves the focus.

## Component contracts

`component-contracts.json` (also `componentContracts`) describes each component once, for every renderer. An agent can read it to learn what a component is for, which props it takes on each platform, and what it needs to be accessible. Its JSON Schema is `component-contracts.schema.json` (also `@vllnt/ui-core/contracts.schema.json`); `validateComponentContracts(value)` checks the same rules with no dependency and returns a list of problems (empty when valid). Each problem is one sentence with the path, the value received and what to use next, for example `components.button.props.size.default is "huge"; use one of "sm", "md", "lg".`

Contracts are keyed by kebab-case id. Each one has:

| Field | Required | What |
| --- | --- | --- |
| `name` | yes | The exported component name, such as `Button`. |
| `description` | yes | What the component is for and when to choose it. |
| `platforms` | yes | The supported renderers (`web`, `native`). Each may name the host props it forwards (`inherits`, in words) and its own `props`. |
| `props` | yes | Props every platform takes with the same name, type and values. |
| `states` | no | States the component draws differently, such as `disabled` or `pressed`, each with a `description`. |
| `accessibility` | no | The WAI-ARIA `role`, and `labels` it needs, each with `required` and a `description`. |
| `intents` | no | The input intents (`activate`, `dismiss`, `next`, `previous`) that run the component's actions as a key does. Each name appears once. |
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

GlassCard and GlassPanel are web-only contracts for now: one `material` prop each, with a web drift check. A native entry joins them when the native glass components ship.

Button and Badge are full contracts. Both have a web drift check, and Button also has a native one. Card, Heading and Text list their portable options only, and have no drift check yet.
