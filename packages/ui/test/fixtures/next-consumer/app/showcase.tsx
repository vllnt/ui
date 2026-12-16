"use client";

import { type ReactNode, useState } from "react";

import {
  Badge,
  Button,
  Callout,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  FlowDiagram,
  Link,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  toast,
  Toaster,
} from "@vllnt/ui";

const DIAGRAM_NODES = [
  { data: { label: "Source" }, id: "node-1", position: { x: 24, y: 40 } },
  { data: { label: "Verified" }, id: "node-2", position: { x: 240, y: 40 } },
];

const DIAGRAM_EDGES = [{ id: "edge-1-2", source: "node-1", target: "node-2" }];

export function Showcase(): ReactNode {
  const [count, setCount] = useState(0);

  return (
    <div className="space-y-6">
      <section aria-labelledby="controls-heading" className="space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-sm font-medium" id="controls-heading">
            Interactive Controls
          </h2>
          <Badge variant="secondary">Flat default</Badge>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button
            onClick={() => {
              setCount((current) => current + 1);
            }}
            type="button"
          >
            Increment counter ({count})
          </Button>
          <Button
            onClick={() => {
              toast("Anti-regression notification", {
                description: "Toast rendered inside Next.js 16 consumer.",
              });
            }}
            type="button"
            variant="outline"
          >
            Show toast
          </Button>
          <Dialog>
            <DialogTrigger asChild>
              <Button type="button" variant="secondary">
                Open dialog
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Consumer dialog</DialogTitle>
                <DialogDescription>
                  Press Escape to verify accessible modal dismissal.
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <DialogClose asChild>
                  <Button type="button" variant="outline">
                    Close dialog
                  </Button>
                </DialogClose>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </section>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Flat surface</CardTitle>
            <CardDescription>
              Default monochrome surface without glass opt-in.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            <p className="text-sm text-foreground">
              Counter value: <span data-testid="counter-value">{count}</span>
            </p>
            <Link external href="https://ui.vllnt.com">
              VLLNT UI documentation
            </Link>
          </CardContent>
        </Card>

        <div data-glass="on">
          <Card className="vllnt-glass vllnt-glass-dense">
            <CardHeader>
              <CardTitle>Glass surface</CardTitle>
              <CardDescription>
                Opt-in translucent glass surface with AA-checked contrast.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-foreground">
                Scoped inside data-glass=&quot;on&quot;.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>

      <Callout title="Verification status" variant="neutral">
        Rendered with NextAdapter and isolated Tailwind preset CSS.
      </Callout>

      <section aria-labelledby="tabs-heading" className="space-y-2">
        <h2 className="text-sm font-medium" id="tabs-heading">
          Navigation Tabs
        </h2>
        <Tabs defaultValue="overview">
          <TabsList>
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="details">Details</TabsTrigger>
          </TabsList>
          <TabsContent value="overview">
            <p className="pt-2 text-sm text-foreground">
              Overview panel content for initial render verification.
            </p>
          </TabsContent>
          <TabsContent value="details">
            <p className="pt-2 text-sm text-foreground">
              Details panel active after interactive tab switch.
            </p>
          </TabsContent>
        </Tabs>
      </section>

      <section aria-labelledby="diagram-heading" className="space-y-2">
        <h2 className="text-sm font-medium" id="diagram-heading">
          Flow Diagram
        </h2>
        <FlowDiagram
          edges={DIAGRAM_EDGES}
          height={240}
          nodes={DIAGRAM_NODES}
          title="Pipeline flow"
        />
      </section>

      <Toaster />
    </div>
  );
}
