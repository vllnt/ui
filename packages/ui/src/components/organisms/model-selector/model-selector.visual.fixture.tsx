import { useState } from "react";

import { type ModelInfo, ModelSelector } from "./model-selector";

const MODELS: ModelInfo[] = [
  { id: "provider-a/model-one", name: "Model One" },
  { id: "provider-b/model-two", name: "Model Two" },
];

/**
 * A ModelSelector that starts open. A component test cannot pass the required
 * `onOpenChange` function through `mount`, so this fixture holds the state.
 *
 * @returns The open selector with two models.
 */
export function OpenModelSelector() {
  const [open, setOpen] = useState(true);

  return <ModelSelector models={MODELS} onOpenChange={setOpen} open={open} />;
}
