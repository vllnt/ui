"use client";

import { useCallback } from "react";

import { FOCUS_RING } from "../../../lib/focus-ring";
import { cn } from "../../../lib/utils";

import { useSocialFab, type UseSocialFabOptions } from "./use-social-fab";

export type SharePlatformConfig = {
  buildUrl: (pageUrl: string, pageTitle: string) => string;
  key: string;
  label: string;
};

export type SocialFabActionConfig = {
  id: string;
  label: string;
  onClick: () => void;
};

export type SocialFabLabels = {
  close: string;
  share: string;
};

export type SocialFabProps = {
  actions: SocialFabActionConfig[];
  /** Bottom offset in pixels (default: 24) - use higher value to avoid overlapping fixed bars */
  bottomOffset?: number;
  /** Hide the FAB (e.g., when footer is visible) */
  hidden?: boolean;
  labels: SocialFabLabels;
  /** Main button text (default: ⋯) */
  mainText?: string;
  onAction?: (actionId: string) => void;
  onClose?: (trigger: string) => void;
  onOpen?: (trigger: string, device: string) => void;
  /** Right offset in pixels (default: 24) */
  rightOffset?: number;
  sharePlatforms?: SharePlatformConfig[];
};

const ACTION_BUTTON = cn(
  "rounded px-3 py-1.5 text-left text-sm transition-colors hover:bg-accent",
  FOCUS_RING,
);

function ShareMenu({
  onPlatformSelect,
  platforms,
}: {
  onPlatformSelect: (key: string) => void;
  platforms: SharePlatformConfig[];
}) {
  return (
    <div className="flex flex-col gap-0.5 rounded-md border border-zinc-300 bg-background p-1.5 shadow-md dark:border-zinc-600">
      {platforms.map((p) => {
        const handleSelectSharePlatform = () => {
          onPlatformSelect(p.key);
        };
        return (
          <button
            className={cn(
              "rounded px-3 py-1.5 text-left text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground",
              FOCUS_RING,
            )}
            key={p.key}
            onClick={handleSelectSharePlatform}
            type="button"
          >
            {p.label}
          </button>
        );
      })}
    </div>
  );
}

function ActionButton({ action }: { action: SocialFabActionConfig }) {
  const handleRunAction = action.onClick;
  return (
    <button className={ACTION_BUTTON} onClick={handleRunAction} type="button">
      {action.label}
    </button>
  );
}

function ActionPanel({
  actions,
  hasShareMenu,
  isMobile,
  onShareHover,
  onShareLeave,
  shareLabel,
  shareMenuOpen,
}: {
  actions: SocialFabActionConfig[];
  hasShareMenu: boolean;
  isMobile: boolean;
  onShareHover: () => void;
  onShareLeave: () => void;
  shareLabel: string;
  shareMenuOpen: boolean;
}) {
  const shareAction = actions.find((a) => a.id === "share");
  const otherActions = actions.filter((a) => a.id !== "share");
  const handleShareClick = shareAction?.onClick;
  const handleShareMouseEnter = isMobile ? undefined : onShareHover;
  const handleShareMouseLeave = isMobile ? undefined : onShareLeave;
  /* At desktop widths the menu opens on hover and on keyboard focus. */
  const sharePopup = hasShareMenu && !isMobile;

  return (
    <div className="flex flex-col gap-0.5 rounded-md border border-zinc-300 bg-background p-1.5 shadow-md dark:border-zinc-600">
      {shareAction ? (
        <button
          aria-expanded={sharePopup ? shareMenuOpen : undefined}
          aria-haspopup={sharePopup ? "true" : undefined}
          className={ACTION_BUTTON}
          onClick={handleShareClick}
          onFocus={handleShareMouseEnter}
          onMouseEnter={handleShareMouseEnter}
          onMouseLeave={handleShareMouseLeave}
          type="button"
        >
          {shareLabel}
        </button>
      ) : null}
      {otherActions.map((action) => (
        <ActionButton action={action} key={action.id} />
      ))}
    </div>
  );
}

function MainFabButton({
  isExpanded,
  isMobile,
  labels,
  mainText,
  onToggle,
}: {
  isExpanded: boolean;
  isMobile: boolean;
  labels: SocialFabLabels;
  mainText: string;
  onToggle: () => void;
}) {
  const handleToggleSharePanel = onToggle;
  return (
    <button
      aria-expanded={isExpanded}
      aria-label={isExpanded ? labels.close : labels.share}
      className={cn(
        "flex size-10 items-center justify-center rounded-md",
        "border border-zinc-300 bg-background dark:border-zinc-600",
        "transition-all duration-200 ease-out",
        "hover:-translate-y-0.5 hover:border-zinc-400 hover:shadow-md dark:hover:border-zinc-500",
        FOCUS_RING,
      )}
      onClick={handleToggleSharePanel}
      type="button"
    >
      <span className="text-sm font-mono">
        {isMobile && isExpanded ? "✕" : mainText}
      </span>
    </button>
  );
}

function Backdrop({ onClose }: { onClose: () => void }) {
  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-40 bg-black/10"
      onClick={onClose}
    />
  );
}

function ExpandedPanel({
  actions,
  fab,
  labels,
  onPlatformSelect,
  sharePlatforms,
}: {
  actions: SocialFabActionConfig[];
  fab: ReturnType<typeof useSocialFab>;
  labels: SocialFabLabels;
  onPlatformSelect: (key: string) => void;
  sharePlatforms: SharePlatformConfig[];
}) {
  const hasShareMenu = sharePlatforms.length > 0;

  /* The action panel comes first in the DOM, so Tab runs from Share through
   * the other actions to the platforms. `flex-col-reverse` draws the platform
   * list above it, where it sat before. */
  return (
    <div
      className={cn(
        "flex flex-col-reverse gap-2 transition-all duration-200 ease-out",
        fab.state.isExpanded
          ? "translate-y-0 opacity-100"
          : "pointer-events-none translate-y-2 opacity-0",
      )}
      inert={!fab.state.isExpanded}
    >
      <ActionPanel
        actions={actions}
        hasShareMenu={hasShareMenu}
        isMobile={fab.state.isMobile}
        onShareHover={fab.handleShareHover}
        onShareLeave={fab.handleShareLeave}
        shareLabel={labels.share}
        shareMenuOpen={fab.state.showShareMenu}
      />
      {fab.state.showShareMenu && hasShareMenu ? (
        <div
          onMouseEnter={fab.handleShareHover}
          onMouseLeave={fab.handleShareLeave}
        >
          <ShareMenu
            onPlatformSelect={onPlatformSelect}
            platforms={sharePlatforms}
          />
        </div>
      ) : null}
    </div>
  );
}

const EMPTY_SHARE_PLATFORMS: SharePlatformConfig[] = [];

export function SocialFAB({
  actions,
  bottomOffset = 24,
  hidden = false,
  labels,
  mainText = "⋯",
  onAction,
  onClose,
  onOpen,
  rightOffset = 24,
  sharePlatforms = EMPTY_SHARE_PLATFORMS,
}: SocialFabProps) {
  const options: UseSocialFabOptions = { onAction, onClose, onOpen };
  const fab = useSocialFab(options);

  const handleBackdrop = useCallback(() => {
    fab.close("backdrop");
  }, [fab]);
  const handlePlatformSelect = useCallback(
    (key: string) => {
      const platform = sharePlatforms.find((p) => p.key === key);
      if (platform) {
        window.open(
          platform.buildUrl(window.location.href, document.title),
          "_blank",
          "noopener,noreferrer",
        );
      }
    },
    [sharePlatforms],
  );

  if (hidden) return null;

  return (
    <>
      {fab.state.isMobile && fab.state.isExpanded ? (
        <Backdrop onClose={handleBackdrop} />
      ) : null}
      <div
        className="fixed z-50 flex flex-col items-end gap-2"
        onMouseEnter={fab.handleMouseEnter}
        onMouseLeave={fab.handleMouseLeave}
        style={{ bottom: `${bottomOffset}px`, right: `${rightOffset}px` }}
      >
        <ExpandedPanel
          actions={actions}
          fab={fab}
          labels={labels}
          onPlatformSelect={handlePlatformSelect}
          sharePlatforms={sharePlatforms}
        />
        <MainFabButton
          isExpanded={fab.state.isExpanded}
          isMobile={fab.state.isMobile}
          labels={labels}
          mainText={mainText}
          onToggle={fab.handleToggle}
        />
      </div>
    </>
  );
}
