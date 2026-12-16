import { type ReactElement, useMemo, useState } from "react";

import { createManualIntentProvider } from "@vllnt/ui-core/spatial";

import { IntentScope } from "../../../lib/intent-scope";

import { RadialMenu, RadialMenuItem } from "./radial-menu";

type RingPreviewProps = {
  readonly count: number;
  readonly startAngle?: number;
  readonly sweep?: number;
};

/** A menu of `count` items, open and centred in a box up to 400 x 400 px, with the last action said in text. */
export function RingPreview({
  count,
  startAngle,
  sweep,
}: RingPreviewProps): ReactElement {
  const [last, setLast] = useState("none");
  return (
    <div className="relative h-[400px] w-[400px] max-w-full">
      <RadialMenu
        defaultOpen
        label="Quick actions"
        {...(startAngle === undefined ? {} : { startAngle })}
        {...(sweep === undefined ? {} : { sweep })}
      >
        {Array.from({ length: count }, (_, index) => (
          <RadialMenuItem
            key={index}
            label={`Item ${index + 1}`}
            onSelect={setLast}
            value={`item-${index + 1}`}
          />
        ))}
      </RadialMenu>
      <p className="absolute bottom-0 left-0 text-sm">Last action: {last}</p>
    </div>
  );
}

/**
 * An open menu with a danger item, and a button that sends the voice `activate`
 * intent that arms it. A press outside the ring closes it, so a spec dispatches
 * the click and sends no pointer events.
 */
export function DangerPreview(): ReactElement {
  const provider = useMemo(() => createManualIntentProvider(), []);
  const providers = useMemo(() => [provider], [provider]);
  const [last, setLast] = useState("none");
  return (
    <IntentScope providers={providers}>
      <div className="relative h-[400px] w-[400px]">
        <button
          onClick={() => {
            provider.send({
              intent: "activate",
              source: "voice",
              target: "Delete",
            });
          }}
          type="button"
        >
          Say delete
        </button>
        <RadialMenu defaultOpen label="Quick actions">
          <RadialMenuItem label="Copy" onSelect={setLast} value="copy" />
          <RadialMenuItem
            label="Delete"
            onSelect={setLast}
            tone="danger"
            value="delete"
          />
        </RadialMenu>
        <p className="absolute bottom-0 left-0 text-sm">Last action: {last}</p>
      </div>
    </IntentScope>
  );
}

/** A trigger that opens a controlled menu with a disabled item, and says the last action in text. */
export function TriggerPreview(): ReactElement {
  const [open, setOpen] = useState(false);
  const [last, setLast] = useState("none");
  return (
    <div className="relative h-[400px] w-[400px]">
      <button
        onClick={() => {
          setOpen(true);
        }}
        type="button"
      >
        Open menu
      </button>
      <p>Last action: {last}</p>
      <RadialMenu label="Quick actions" onOpenChange={setOpen} open={open}>
        <RadialMenuItem label="Copy" onSelect={setLast} value="copy" />
        <RadialMenuItem label="Paste" onSelect={setLast} value="paste" />
        <RadialMenuItem disabled label="Archive" value="archive" />
        <RadialMenuItem label="Cut" onSelect={setLast} value="cut" />
      </RadialMenu>
    </div>
  );
}
