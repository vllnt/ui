"use client";

import { memo, type ReactNode } from "react";

import {
  Background,
  BackgroundVariant,
  type ColorMode,
  type FitViewOptions,
  type NodeMouseHandler,
  ReactFlow,
} from "@xyflow/react";
import { useTheme } from "next-themes";

import { cn } from "../../../lib/utils";

import { FlowControls } from "./flow-controls";
import type { CopyStatus, FlowDiagramEdge, FlowDiagramNode } from "./types";

type FlowCanvasProps = {
  allowCopy: boolean;
  allowFullscreen: boolean;
  className?: string;
  copyStatus?: CopyStatus;
  edges: FlowDiagramEdge[];
  fitView: boolean;
  fitViewOptions?: FitViewOptions;
  height: number | string;
  isFullscreen: boolean;
  nodes: FlowDiagramNode[];
  onCopy?: () => void;
  onFitView: () => void;
  onFullscreen?: () => void;
  onNodeClick?: NodeMouseHandler;
  onZoomIn: () => void;
  onZoomOut: () => void;
  showControls: boolean;
  title?: string;
};

const REACT_FLOW_CLASS = [
  "[--xy-node-background-color:oklch(var(--card))]",
  "[--xy-node-color:oklch(var(--card-foreground))]",
  "[--xy-node-border:1px_solid_oklch(var(--border))]",
  // Node container styling — no !important on bg/color so inline styles take precedence
  "[&_.react-flow__node]:rounded-md",
  "[&_.react-flow__node]:border",
  "[&_.react-flow__node]:border-border",
  "[&_.react-flow__node]:bg-card",
  "[&_.react-flow__node]:px-4",
  "[&_.react-flow__node]:py-2",
  "[&_.react-flow__node]:shadow-sm",
  // Node text styling — defaults, overridable by inline style.color
  "[&_.react-flow__node]:text-sm",
  "[&_.react-flow__node]:text-card-foreground",
  "[&_.react-flow__node]:font-medium",
  // Edge styling
  "[&_.react-flow__edge-path]:!stroke-muted-foreground",
  "[&_.react-flow__edge-path]:!stroke-2",
  // Arrow marker styling
  "[&_.react-flow__arrowhead_polyline]:!fill-muted-foreground",
  "[&_.react-flow__arrowhead_polyline]:!stroke-muted-foreground",
].join(" ");

type FlowFrameProps = Pick<
  FlowCanvasProps,
  "className" | "height" | "isFullscreen" | "title"
> & { children: ReactNode };

/**
 * The title and the bordered frame around the canvas. In the page the frame
 * takes its height from the `height` prop. In fullscreen the wrapper fills the
 * dialog body and the frame takes what the title leaves: a percentage height
 * on a wrapper of automatic height would collapse the canvas to nothing.
 */
function FlowFrame({
  children,
  className,
  height,
  isFullscreen,
  title,
}: FlowFrameProps) {
  return (
    <div
      className={cn(
        "relative w-full",
        isFullscreen && "flex h-full flex-col",
        className,
      )}
    >
      {title ? (
        <div className="mb-2 shrink-0 text-sm font-medium text-foreground">
          {title}
        </div>
      ) : null}
      <div
        className={cn(
          "relative w-full rounded-lg border border-border bg-background overflow-hidden",
          isFullscreen && "min-h-0 flex-1",
        )}
        style={isFullscreen ? undefined : { height }}
      >
        {children}
      </div>
    </div>
  );
}

export const FlowCanvas = /* @__PURE__ */ memo(function FlowCanvas({
  allowCopy,
  allowFullscreen,
  className,
  copyStatus,
  edges,
  fitView,
  fitViewOptions,
  height,
  isFullscreen,
  nodes,
  onCopy,
  onFitView,
  onFullscreen,
  onNodeClick,
  onZoomIn,
  onZoomOut,
  showControls,
  title,
}: FlowCanvasProps) {
  const { resolvedTheme } = useTheme();
  const colorMode: ColorMode = resolvedTheme === "dark" ? "dark" : "light";

  return (
    <FlowFrame
      className={className}
      height={height}
      isFullscreen={isFullscreen}
      title={title}
    >
      <ReactFlow
        className={REACT_FLOW_CLASS}
        colorMode={colorMode}
        edges={edges}
        elementsSelectable={false}
        fitView={fitView}
        fitViewOptions={fitViewOptions ?? { padding: 0.2 }}
        nodes={nodes}
        nodesConnectable={false}
        nodesDraggable={false}
        onNodeClick={onNodeClick}
        panOnScroll
        proOptions={{ hideAttribution: true }}
        zoomOnScroll
      >
        <Background
          className="!bg-background [&>pattern>circle]:fill-muted-foreground/20"
          gap={16}
          size={1}
          variant={BackgroundVariant.Dots}
        />
        {showControls ? (
          <FlowControls
            copyStatus={copyStatus}
            onCopy={onCopy}
            onFitView={onFitView}
            onFullscreen={onFullscreen}
            onZoomIn={onZoomIn}
            onZoomOut={onZoomOut}
            showCopy={allowCopy}
            showFullscreen={allowFullscreen}
          />
        ) : null}
      </ReactFlow>
    </FlowFrame>
  );
});
