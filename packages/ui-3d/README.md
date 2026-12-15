# @vllnt/ui-3d

React Three Fiber primitives that place VLLNT UI scenes in 3D. A scene is the JSON `SceneSpec` from `@vllnt/ui-core/scene`. This package draws it: panels of real DOM, labels, depth layers, a camera-fixed HUD, an accessible mirror, and headset intents.

Status: canary. The first npm publish is not done yet.

## Install

```sh
pnpm add @vllnt/ui-3d @vllnt/ui-core react three @react-three/fiber @react-three/drei
```

The package has **no runtime dependencies**. Everything it needs is a peer you already have in a React Three Fiber app.

| Peer | Range | Why this range |
| --- | --- | --- |
| `react` | `^19.0.0` | React Three Fiber 9 and drei 10 are React 19 only. |
| `@react-three/fiber` | `^9.8.2` | The range the tests ran on. |
| `@react-three/drei` | `^10.7.9` | The range the tests ran on. |
| `three` | `>=0.187.0 <0.188.0` | three.js breaks between minors and ships no stability promise. We test one minor and ask for that one. A consumer cannot share one patch of every library, so the range is one minor wide, not one patch. |
| `@vllnt/ui-core` | `>=0.1.0 <0.2.0` | `./scene` and `./spatial`. Pre-1.0 minors may move them, so the range is the 0.1 line. |

## Use

All components go inside `<Canvas>`.

```tsx
import { Canvas } from "@react-three/fiber";
import type { SceneNode, SceneSpec } from "@vllnt/ui-core/scene";
import { SceneA11yMirror, SceneLayerStack, ScenePanel } from "@vllnt/ui-3d";

function Scene({ node, spec }: { node: SceneNode; spec: SceneSpec }) {
  return (
    <Canvas>
      <SceneLayerStack>
        <ScenePanel node={node} size={[0.6, 0.4]}>
          <button type="button">Save</button>
        </ScenePanel>
      </SceneLayerStack>
      <SceneA11yMirror spec={spec} onAction={(intent, node) => run(node.id, intent)} />
    </Canvas>
  );
}
```

| Component | What it does |
| --- | --- |
| `ScenePanel` | A flat panel of real DOM (drei `Html transform`). Focus order, ARIA and text work as on a page. `size` is in metres; one CSS pixel is one millimetre. |
| `SceneLabel` | A billboard. Its children are three.js objects (mesh text, a sprite), so it also draws in an immersive session. |
| `SceneLayerStack` | Draws its children back to front by `node.placement.depth` (`sortByDepth`; equal depths keep their order). Each layer gets a higher `renderOrder` and its meshes stop writing depth. |
| `SceneHudAnchor` | Keeps its children in front of the camera, 1 m by default, and turns with it. |
| `SceneA11yMirror` | A hidden list with one real button per node: the keyboard and screen reader path to the canvas. |
| `createXrIntentProvider` (`@vllnt/ui-3d/xr`) | Headset `select` runs `activate`, `squeeze` runs `dismiss`. |

A placement's `depth` pushes a node toward the viewer along its own z axis, by `depthOffset` (1 px = 1 mm). A placement with `billboard: true` turns to face the camera. `anchor: "camera"` is `SceneHudAnchor`'s job: `ScenePanel` and `SceneLabel` place in the world.

## Context does not cross the DOM root: `bridge`

drei `Html` mounts its children in a **second React root**. React context from your app (a theme, an `IntentScope`) does not reach it. CSS still inherits.

`ScenePanel` and `SceneA11yMirror` take a `bridge`: a component that wraps what they draw inside that root. Provide the context again there.

```tsx
import { IntentScope } from "@vllnt/ui";
import type { SceneBridge } from "@vllnt/ui-3d";

const Bridge: SceneBridge = ({ children }) => (
  <IntentScope providers={providers}>{children}</IntentScope>
);

<ScenePanel bridge={Bridge} node={node} size={[0.6, 0.4]}>
  <RadialMenu label="Quick actions" defaultOpen>…</RadialMenu>
</ScenePanel>;
```

The bridge is generic: any provider works (a theme, a store). The package does not import `@vllnt/ui`.

## Keyboard and screen readers: `SceneA11yMirror`

A button runs its node's `activate` on a click, Enter or Space. Escape runs `dismiss`, the next keys `next` and the previous keys `previous`, as `intentKeys` in `@vllnt/ui-core/spatial` says. A key that runs an intent does not also scroll the page. A node runs the intents in its `intents` list and no others. Without `activate` the button is `aria-disabled` and does nothing.

The list is named `Scene`. Pass `label` to name it for your page: `<SceneA11yMirror label="Checkout" … />`. It stays in the page, focusable and in the accessibility tree, when the camera turns away from the scene.

`onAction(intent, node)` has no `source`: a key press or a click is not an `InputIntent`. Map it to your own handler, or send `{ intent, source, target: node.label }` through your provider.

Check scenes that come from an agent with `validateSceneSpec` before you pass them in.

## Headsets: `@vllnt/ui-3d/xr`

```ts
import { createXrIntentProvider } from "@vllnt/ui-3d/xr";

const provider = createXrIntentProvider(session); // an XRSession, or anything with its two event methods
const stop = provider.start((intent) => handle(intent));
```

`select` and `squeeze` fire after the release, which is when `gestureToIntent` acts. How a headset maps a hand pose to those events is up to its browser. The entry loads nothing from React or three.js.

## Limits

- **DOM is not drawn in an immersive headset session.** No browser puts DOM in the XR framebuffer. Use `SceneLabel` with mesh text, the intent providers, and a paired keyboard there.
- The mirror is visually hidden, and its whole list is clipped, so a sighted keyboard user who tabs into it sees no focus indicator. Show focus on the matching 3D node yourself, from `onAction`. Version 0.1.0 does not solve this.
- `SceneLayerStack` sets `depthWrite` and `renderOrder` when it renders, and gives each material its own `depthWrite` back when it renders again or unmounts. A mesh that mounts later inside a layer, without the stack rendering, keeps its own material settings.
- A material shared by meshes in two places is one object. While a `SceneLayerStack` holds it, it stops writing depth for every mesh that uses it, also those outside the stack. Give each layer its own material.
- The mirror's names, buttons, focus and keys are tested in a DOM. It is **not verified with a screen reader**.
- Not verified on a real headset.

## Size

Minified, peers external. Budgets are in `scripts/size-budget.json`; `node scripts/check-size.mjs` checks them and prints the current numbers. Measured at 0.1.0:

| Entry | Minified | Gzip |
| --- | --- | --- |
| `@vllnt/ui-3d` | 3,538 B | 1,594 B |
| `@vllnt/ui-3d/xr` | 397 B | 273 B |
