import { useState } from "react";

import { useReturnFocus } from "../../../lib/use-return-focus";
import { CompletionDialog } from "../../molecules/completion-dialog/completion-dialog";
import { Sidebar } from "../../molecules/sidebar/sidebar";
import { SidebarToggle } from "../../molecules/sidebar-toggle/sidebar-toggle";
import { Button } from "../button/button";
import { Dialog, DialogContent, DialogTitle } from "../dialog/dialog";
import {
  SidebarProvider,
  useSidebar,
} from "../sidebar-provider/sidebar-provider";

import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "./tooltip";

/**
 * Wraps a control in a tooltip, then a button to tab to. Playwright CT passes
 * props as plain data, so each harness below keeps its own state.
 *
 * @param props - The control the tooltip describes, and the popup it opens,
 * which sits outside the tooltip so focus inside it does not open the tooltip.
 * @returns The tooltip around the control, a button to tab to, then the popup.
 */
function WithTooltip({
  children,
  popup,
}: {
  children: React.ReactNode;
  popup?: React.ReactNode;
}): React.ReactElement {
  return (
    <TooltipProvider delayDuration={0}>
      <div className="relative flex h-96 w-96 flex-col items-start gap-4 p-6">
        <Tooltip>
          <TooltipTrigger asChild>
            <span className="inline-block">{children}</span>
          </TooltipTrigger>
          <TooltipContent>About this control</TooltipContent>
        </Tooltip>
        <Button variant="outline">Next</Button>
        {popup}
      </div>
    </TooltipProvider>
  );
}

/** A dialog with no trigger, opened from a button; `useReturnFocus` returns focus. */
export function ReturnFocusDialog(): React.ReactElement {
  const [open, setOpen] = useState(false);
  const returnFocus = useReturnFocus();

  return (
    <WithTooltip
      popup={
        <Dialog onOpenChange={setOpen} open={open}>
          <DialogContent {...returnFocus}>
            <DialogTitle>Details</DialogTitle>
          </DialogContent>
        </Dialog>
      }
    >
      <Button
        onClick={() => {
          setOpen(true);
        }}
        variant="outline"
      >
        Open
      </Button>
    </WithTooltip>
  );
}

/** A CompletionDialog opened from a button, modal or not. */
export function OpenedCompletionDialog({
  modal,
}: {
  modal: boolean;
}): React.ReactElement {
  const [open, setOpen] = useState(false);
  const close = () => {
    setOpen(false);
  };

  return (
    <WithTooltip
      popup={
        <CompletionDialog
          isOpen={open}
          modal={modal}
          onCancel={close}
          onClose={close}
          onConfirm={close}
          title="Done?"
        />
      }
    >
      <Button
        onClick={() => {
          setOpen(true);
        }}
        variant="outline"
      >
        Open
      </Button>
    </WithTooltip>
  );
}

function SidebarToggleInTooltip(): React.ReactElement {
  const { open, setOpen } = useSidebar();

  return (
    <WithTooltip>
      <SidebarToggle
        onToggle={() => {
          setOpen(!open);
        }}
        open={open}
      />
    </WithTooltip>
  );
}

/** A mobile Sidebar opened from its SidebarToggle. */
export function MobileSidebar(): React.ReactElement {
  return (
    <SidebarProvider>
      <SidebarToggleInTooltip />
      <Sidebar
        pathname="/button"
        sections={[
          {
            items: [{ href: "/button", title: "Button" }],
            title: "Components",
          },
        ]}
      />
    </SidebarProvider>
  );
}
