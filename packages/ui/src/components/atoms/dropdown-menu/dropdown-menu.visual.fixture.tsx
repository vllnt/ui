import { useState } from "react";

import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "./dropdown-menu";

/** More actions than the menu shows at once, so the highlight must scroll. */
const ACTIONS = [
  "Cut",
  "Copy",
  "Paste",
  "Duplicate",
  "Rename",
  "Archive",
  "Move",
  "Share",
  "Export",
  "Print",
  "Details",
  "Delete",
] as const;

/** The action the fixture disables, so the keyboard must skip it. */
const DISABLED_ACTION = "Archive";

/**
 * A long virtual-focus menu and a line that names the last action it ran.
 * Playwright CT passes props as plain data, so the state lives here.
 */
export function VirtualFocusMenu(): React.ReactElement {
  const [last, setLast] = useState("none");

  return (
    <div className="flex flex-col items-start gap-4 p-4">
      <DropdownMenu>
        <DropdownMenuTrigger className="rounded-md border px-4 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">
          Actions
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="start"
          className="max-h-48 overflow-y-auto"
          focusModel="virtual"
        >
          {ACTIONS.map((action) => (
            <DropdownMenuItem
              disabled={action === DISABLED_ACTION}
              key={action}
              onSelect={() => {
                setLast(action);
              }}
            >
              {action}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      <p role="status">Last action: {last}</p>
    </div>
  );
}

/**
 * A menu whose item is a `<button>` given with `asChild`, and a line that
 * counts the button's clicks and the item's selects. Playwright CT passes
 * props as plain data, so the counts live here.
 */
export function AsChildButtonMenu({
  focusModel,
}: {
  focusModel?: "roving" | "virtual";
}): React.ReactElement {
  const [counts, setCounts] = useState({ clicks: 0, selects: 0 });

  return (
    <div className="flex flex-col items-start gap-4 p-4">
      <DropdownMenu>
        <DropdownMenuTrigger>Actions</DropdownMenuTrigger>
        <DropdownMenuContent align="start" focusModel={focusModel}>
          <DropdownMenuItem
            asChild
            onSelect={() => {
              setCounts((last) => ({ ...last, selects: last.selects + 1 }));
            }}
          >
            <button
              onClick={() => {
                setCounts((last) => ({ ...last, clicks: last.clicks + 1 }));
              }}
              type="button"
            >
              Save
            </button>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <p role="status">
        clicks={counts.clicks} selects={counts.selects}
      </p>
    </div>
  );
}

/**
 * A menu of an `asChild` checkbox item and two `asChild` radio items, all
 * `<button>`s, and a line that logs each button click and value change in
 * order. Playwright CT passes props as plain data, so the log lives here.
 * `closeOnSelect` goes to the radio items.
 */
export function AsChildCheckableMenu({
  closeOnSelect = true,
}: {
  closeOnSelect?: boolean;
}): React.ReactElement {
  const [log, setLog] = useState<string[]>([]);
  const [checked, setChecked] = useState(false);
  const [value, setValue] = useState("a");
  const note = (entry: string) => {
    setLog((last) => [...last, entry]);
  };

  return (
    <div className="flex flex-col items-start gap-4 p-4">
      <DropdownMenu>
        <DropdownMenuTrigger>View</DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          <DropdownMenuCheckboxItem
            asChild
            checked={checked}
            onCheckedChange={(next) => {
              note(`checked:${String(next)}`);
              setChecked(next);
            }}
          >
            <button
              onClick={() => {
                note("click");
              }}
              type="button"
            >
              Grid
            </button>
          </DropdownMenuCheckboxItem>
          <DropdownMenuRadioGroup
            onValueChange={(next) => {
              note(`radio:${next}`);
              setValue(next);
            }}
            value={value}
          >
            {["Alpha", "Beta"].map((name) => (
              <DropdownMenuRadioItem
                asChild
                closeOnSelect={closeOnSelect}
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
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
      <p role="status">{log.join(",")}</p>
    </div>
  );
}

/**
 * A menu with a submenu of two `asChild` radio items, `<button>`s that keep
 * the menu open, and a line that logs each button click, value change and
 * submenu open change in order.
 */
export function SubmenuKeepOpenRadioMenu(): React.ReactElement {
  const [log, setLog] = useState<string[]>([]);
  const [value, setValue] = useState("a");
  const note = (entry: string) => {
    setLog((last) => [...last, entry]);
  };

  return (
    <div className="flex flex-col items-start gap-4 p-4">
      <DropdownMenu>
        <DropdownMenuTrigger>View</DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          <DropdownMenuItem>First</DropdownMenuItem>
          <DropdownMenuSub
            onOpenChange={(open) => {
              note(`sub:${String(open)}`);
            }}
          >
            <DropdownMenuSubTrigger>More</DropdownMenuSubTrigger>
            <DropdownMenuSubContent>
              <DropdownMenuRadioGroup
                onValueChange={(next) => {
                  note(`radio:${next}`);
                  setValue(next);
                }}
                value={value}
              >
                {["Alpha", "Beta"].map((name) => (
                  <DropdownMenuRadioItem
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
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuSubContent>
          </DropdownMenuSub>
        </DropdownMenuContent>
      </DropdownMenu>
      <p role="status">{log.join(",")}</p>
    </div>
  );
}
