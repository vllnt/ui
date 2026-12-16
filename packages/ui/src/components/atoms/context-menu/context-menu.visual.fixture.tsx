import { useState } from "react";

import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuRadioGroup,
  ContextMenuRadioItem,
  ContextMenuTrigger,
} from "./context-menu";

/**
 * A context menu of two `asChild` radio items, `<button>`s that keep the menu
 * open, and a line that logs each button click and value change in order.
 * Playwright CT passes props as plain data, so the log lives here.
 */
export function KeepOpenRadioContextMenu(): React.ReactElement {
  const [log, setLog] = useState<string[]>([]);
  const [value, setValue] = useState("a");
  const note = (entry: string) => {
    setLog((last) => [...last, entry]);
  };

  return (
    <div className="flex flex-col items-start gap-4 p-4">
      <ContextMenu>
        <ContextMenuTrigger className="rounded-md border px-8 py-6 text-sm">
          Canvas
        </ContextMenuTrigger>
        <ContextMenuContent>
          <ContextMenuRadioGroup
            onValueChange={(next) => {
              note(`radio:${next}`);
              setValue(next);
            }}
            value={value}
          >
            {["Alpha", "Beta"].map((name) => (
              <ContextMenuRadioItem
                asChild
                closeOnSelect={false}
                key={name}
                value={name.charAt(0).toLowerCase()}
              >
                <button
                  onClick={() => {
                    note(`click:${name}`);
                  }}
                  type="button"
                >
                  {name}
                </button>
              </ContextMenuRadioItem>
            ))}
          </ContextMenuRadioGroup>
        </ContextMenuContent>
      </ContextMenu>
      <p role="status">{log.join(",")}</p>
    </div>
  );
}
