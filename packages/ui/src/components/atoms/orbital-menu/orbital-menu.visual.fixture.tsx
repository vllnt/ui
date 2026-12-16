import { type ReactElement, useState } from "react";

import { OrbitalMenu, OrbitalMenuItem } from "./orbital-menu";

type OrbitPreviewProps = {
  readonly count: number;
  readonly startAngle?: number;
};

/** A toolbar of `count` items centred in a box up to 480 px wide, with the last action and the dismiss count said in text. */
export function OrbitPreview({
  count,
  startAngle,
}: OrbitPreviewProps): ReactElement {
  const [last, setLast] = useState("none");
  const [dismissed, setDismissed] = useState(0);
  return (
    <div className="h-[480px] w-[480px] max-w-full">
      <p>Last action: {last}</p>
      <p>Dismissed: {dismissed}</p>
      <div className="flex h-[400px] items-center justify-center">
        <OrbitalMenu
          hubLabel="Tools"
          label="Canvas tools"
          onDismiss={() => {
            setDismissed((total) => total + 1);
          }}
          {...(startAngle === undefined ? {} : { startAngle })}
        >
          {Array.from({ length: count }, (_, index) => (
            <OrbitalMenuItem
              key={index}
              label={`Item ${index + 1}`}
              onSelect={setLast}
              value={`item-${index + 1}`}
            />
          ))}
        </OrbitalMenu>
      </div>
    </div>
  );
}

/** A toolbar with a toggle, a disabled item and a danger item, and a button before it to tab from. */
export function ToolbarPreview(): ReactElement {
  const [last, setLast] = useState("none");
  const [pinned, setPinned] = useState(false);
  const [dismissed, setDismissed] = useState(0);
  return (
    <div className="h-[480px] w-[480px]">
      <button type="button">Before</button>
      <p>Last action: {last}</p>
      <p>Dismissed: {dismissed}</p>
      <div className="flex h-[400px] items-center justify-center">
        <OrbitalMenu
          hubLabel="Tools"
          label="Canvas tools"
          onDismiss={() => {
            setDismissed((total) => total + 1);
          }}
        >
          <OrbitalMenuItem label="Copy" onSelect={setLast} value="copy" />
          <OrbitalMenuItem label="Paste" onSelect={setLast} value="paste" />
          <OrbitalMenuItem disabled label="Archive" value="archive" />
          <OrbitalMenuItem
            label="Pin"
            onSelect={(value) => {
              setPinned((was) => !was);
              setLast(value);
            }}
            pressed={pinned}
            value="pin"
          />
          <OrbitalMenuItem
            label="Delete"
            onSelect={setLast}
            tone="danger"
            value="delete"
          />
        </OrbitalMenu>
      </div>
    </div>
  );
}
