import { useState } from "react";

import {
  Menubar,
  MenubarContent,
  MenubarMenu,
  MenubarRadioGroup,
  MenubarRadioItem,
  MenubarTrigger,
} from "./menubar";

/**
 * A menubar whose root menu holds two `asChild` radio items, `<button>`s that
 * keep the menu open, and a line that logs each button click and value change
 * in order.
 */
export function KeepOpenRadioMenubar(): React.ReactElement {
  const [log, setLog] = useState<string[]>([]);
  const [value, setValue] = useState("a");
  const note = (entry: string) => {
    setLog((last) => [...last, entry]);
  };

  return (
    <div className="flex flex-col items-start gap-4 p-4">
      <Menubar>
        <MenubarMenu>
          <MenubarTrigger>View</MenubarTrigger>
          <MenubarContent>
            <MenubarRadioGroup
              onValueChange={(next) => {
                note(`radio:${next}`);
                setValue(next);
              }}
              value={value}
            >
              {["Alpha", "Beta"].map((name) => (
                <MenubarRadioItem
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
                </MenubarRadioItem>
              ))}
            </MenubarRadioGroup>
          </MenubarContent>
        </MenubarMenu>
      </Menubar>
      <p role="status">{log.join(",")}</p>
    </div>
  );
}
