import { useEffect, useState } from "react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "./atoms/dialog/dialog";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from "./atoms/drawer/drawer";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "./atoms/sheet/sheet";

type DismissKind = "dialog" | "drawer" | "sheet";

type DismissPreviewProps = {
  kind: DismissKind;
  overlay?: "none" | "scrim";
};

const POINTER_EVENTS = ["pointerdown", "pointerup"] as const;

/**
 * Keeps the pointer events the page's own `document` hears, in order, as
 * bubble listeners. An event the browser did not send gets a `:synthetic`
 * suffix. Page code and React handlers sit where these listeners do.
 */
function usePointerEventsSeenByPage(): string[] {
  const [seen, setSeen] = useState<string[]>([]);
  useEffect(() => {
    const controller = new AbortController();
    POINTER_EVENTS.forEach((type) => {
      document.addEventListener(
        type,
        (event) => {
          setSeen((entries) => [
            ...entries,
            `${type}${event.isTrusted ? "" : ":synthetic"}`,
          ]);
        },
        { signal: controller.signal },
      );
    });

    return () => {
      controller.abort();
    };
  }, []);

  return seen;
}

type PanelProps = {
  onInside: () => void;
  onOpenChange: (open: boolean) => void;
  onOutside: (type: string) => void;
  overlay?: "none" | "scrim";
};

/** The open panel of the kind, with a button inside it and the outside handlers wired. */
function Panel({
  kind,
  onInside,
  onOpenChange,
  onOutside,
  overlay,
}: PanelProps & { kind: DismissKind }) {
  const inside = (
    <button onClick={onInside} type="button">
      Inside
    </button>
  );
  const onPointerDownOutside = (
    event: CustomEvent<{ originalEvent: Event }>,
  ) => {
    onOutside(event.detail.originalEvent.type);
  };
  if (kind === "sheet") {
    return (
      <Sheet defaultOpen onOpenChange={onOpenChange}>
        <SheetContent onPointerDownOutside={onPointerDownOutside} side="right">
          <SheetTitle>Title</SheetTitle>
          <SheetDescription>Body</SheetDescription>
          {inside}
        </SheetContent>
      </Sheet>
    );
  }
  if (kind === "drawer") {
    return (
      <Drawer defaultOpen onOpenChange={onOpenChange}>
        <DrawerContent onPointerDownOutside={onPointerDownOutside}>
          <DrawerTitle>Title</DrawerTitle>
          <DrawerDescription>Body</DrawerDescription>
          {inside}
        </DrawerContent>
      </Drawer>
    );
  }

  return (
    <Dialog defaultOpen onOpenChange={onOpenChange}>
      <DialogContent
        onPointerDownOutside={onPointerDownOutside}
        overlay={overlay}
      >
        <DialogTitle>Title</DialogTitle>
        <DialogDescription>Body</DialogDescription>
        {inside}
      </DialogContent>
    </Dialog>
  );
}

/**
 * An open dialog, sheet or drawer over a button fixed in the page's top-left
 * corner. Writes what happened into the page: `log` lists the closes, the
 * clicks and what `onPointerDownOutside` reported in `detail.originalEvent`,
 * and `pointers` lists the pointer events the page's `document` heard.
 * Playwright CT passes props as plain data, so the handlers live here.
 */
export function DismissPreview({ kind, overlay }: DismissPreviewProps) {
  const [log, setLog] = useState<string[]>([]);
  const pointers = usePointerEventsSeenByPage();
  const add = (entry: string) => {
    setLog((entries) => [...entries, entry]);
  };

  return (
    <div>
      <button
        data-testid="behind"
        onClick={() => {
          add("behind-click");
        }}
        style={{ left: 0, position: "fixed", top: 0 }}
        type="button"
      >
        Behind
      </button>
      <Panel
        kind={kind}
        onInside={() => {
          add("inside-click");
        }}
        onOpenChange={(open) => {
          add(open ? "open" : "close");
        }}
        onOutside={(type) => {
          add(`outside:${type}`);
        }}
        overlay={overlay}
      />
      <output data-testid="log">{log.join(",")}</output>
      <output data-testid="pointers">{pointers.join(",")}</output>
    </div>
  );
}
