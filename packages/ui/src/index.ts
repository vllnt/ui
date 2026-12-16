// Re-export all components from components/index.ts
export * from "./components";

// Re-export generic content types
export type {
  Content,
  ContentMeta,
  ContentProgress,
  ContentSection,
  ContentSectionMinimal,
  DifficultyLevel,
} from "./types";

// Re-export lib utilities
export {
  getOtherLanguage,
  type HeadingTag,
  LANGUAGE_NAMES,
  type SupportedLanguage,
  type SupportedLanguage as UISupportedLanguage,
} from "./lib/types";
export type { Material, MaterialProps } from "./lib/material";
export type { ShellHealth } from "./lib/shell-health";
export type { ShellLinkData, ShellLinkSlot } from "./lib/shell-link";
export { SHELL_MATERIAL, type ShellMaterial } from "./lib/shell-material";
export {
  type ThemeCookieOptions,
  themeCookieScript,
  type ThemeCookieSeedSettings,
  themeCookieString,
} from "./lib/shell-theme-cookie";
export {
  CUSTOM_THEME_NAME,
  DEFAULT_THEME_PRESET,
  isThemePresetName,
  THEME_CUSTOM_CSS_STORAGE_KEY,
  THEME_CUSTOM_STYLE_ID,
  THEME_PRESET_STORAGE_KEY,
  THEME_PRESETS,
  type ThemePreset,
  type ThemePresetName,
} from "./lib/theme-presets";
export { createChangeSignal } from "./lib/change-signal";
export {
  AdapterImage,
  type AdapterImageProps,
  AdapterLink,
  type AdapterLinkProps,
  type Navigate,
  type NavigateOptions,
  type UIAdapter,
  UIProvider,
  type UIProviderProps,
  useNavigate,
  usePathname,
  useSearchParams,
} from "./lib/ui-adapter";
export {
  type CommandItemEntry,
  type CommandItems,
  createCommandItems,
} from "./lib/command-items";
export { CARD_LINK_FOCUS_RING } from "./lib/card-link-focus-ring";
export { arrangeCommandList, createCommandRanker } from "./lib/command-rank";
export { commandScore } from "./lib/command-score";
export { clamp } from "./lib/clamp";
export { copyText } from "./lib/copy-text";
export {
  createMountedContent,
  type MountedContent,
} from "./lib/mounted-content";
export { resolveLabels } from "./lib/resolve-labels";
export {
  encodeQrMatrix,
  type QrErrorLevel,
  type QrMatrix,
} from "./lib/qr-encoder";
export { createSchemaResolver } from "./lib/schema-resolver";
export { formatChange, normalizeDate } from "./lib/format";
export {
  isStatusTone,
  STATUS_TONES,
  statusDotVariants,
  type StatusTone,
} from "./lib/status-dot";
export { keyByOccurrence } from "./lib/occurrence-keys";
export { projectEquirectangular } from "./lib/project-equirectangular";
export { formatEraYear, yearToPercent } from "./lib/timeline-year";
export {
  moveRovingFocus,
  type RovingFocusOptions,
  type RovingOrientation,
} from "./lib/roving-focus";
export {
  type InputIntent,
  type InputIntentName,
  type IntentHandlers,
  type IntentProvider,
  type IntentResult,
  IntentScope,
  type IntentScopeProps,
  type IntentSource,
  type IntentTargetOptions,
  normalizeIntentTarget,
  useIntentTarget,
} from "./lib/intent-scope";
export {
  diagnoseChildren,
  ringConfirmation,
  RingFace,
  ringItem,
  type RingNodes,
  type RingStyle,
  useDangerGate,
  useRingIntents,
} from "./lib/ring-menu";
// ui-sdk compat helpers: the Radix-shaped API (asChild, data-state, focus and
// dismissal callbacks) that the kit's components build on ui-sdk parts with.
export {
  type AsChildProps,
  asChildProps,
  assignRef,
  type ButtonValueProps,
  checkedState,
  closeAutoFocus,
  type DataAttributes,
  type NarrowPartProps,
  openAutoFocus,
  openState,
  Slot,
  useChangeRelay,
  useElementRef,
  useLazyElementRef,
  withDataAttributes,
} from "./lib/ui-sdk";
export {
  callPreventDefault,
  DismissContext,
  type DismissDetails,
  type DismissHandlers,
  type FocusOutsideEvent,
  type PointerDownOutsideEvent,
  restoreFocus,
  runDismissHandlers,
  useDismissRoot,
  useRegisterDismissHandlers,
  useTouchPressRecord,
} from "./lib/ui-sdk-dismiss";
export {
  createMenuParts,
  type FocusModelProps,
  type InheritedButtonProps,
  MenuContentContext,
  type MenuContentProps,
  MenuDirectionContext,
  type MenuLook,
  PointerContext,
  useMenuContentOptions,
} from "./lib/ui-sdk-menu";
export {
  type PopperAnchorTarget,
  type PopperMeasurable,
  type PopperProps,
  splitPopperProps,
  usePopper,
} from "./lib/use-popper";
export { guardAnimations } from "./lib/web-platform";
export {
  type CloseValueProps,
  dialogBox,
  dialogClose,
  type DialogContentOptions,
  dialogDescription,
  dialogOverlay,
  type DialogPopup,
  dialogPortal,
  dialogRoot,
  dialogTitle,
  dialogTrigger,
  type OpenAliases,
  openAliases,
  type OverlayLook,
  type PopupFocusHandlers,
  type PopupOverlay,
  useDialogPopup,
  waitForOwnExit,
} from "./lib/ui-sdk-dialog";
export { FOCUS_RING, FOCUS_RING_INSET } from "./lib/focus-ring";
export {
  attachEffectButtonClip,
  EFFECT_BUTTON_FACE,
  EFFECT_BUTTON_SHEEN,
} from "./lib/effect-button-clip";
export { evaluateMDXWithFocus } from "./lib/mdx-focus-runtime";
export {
  HIT_AREA,
  HIT_AREA_24,
  HIT_AREA_24_RADIO_CHILD,
  HIT_AREA_DENSE,
  HIT_AREA_SELF,
} from "./lib/hit-area";
export { asChildRoot } from "./lib/as-child-root";
export {
  type ElementValue,
  elementValueText,
  type OmittedElementProps,
  withButtonAttributes,
} from "./lib/html-props";
export { reselectProps } from "./lib/reselect";
export {
  type ControllableStateOptions,
  useControllableState,
} from "./lib/use-controllable-state";
export { useBodyScrollLock } from "./lib/use-body-scroll-lock";
export { useDebounce } from "./lib/use-debounce";
export { useEscapeKey } from "./lib/use-escape-key";
export { useEventCallback } from "./lib/use-event-callback";
export { containTab, useFocusContainment } from "./lib/use-focus-containment";
export { useHorizontalScroll } from "./lib/use-horizontal-scroll";
export {
  type HoverDismissHandlers,
  useHoverDismiss,
  type UseHoverDismissResult,
} from "./lib/use-hover-dismiss";
export { useLiveDate } from "./lib/use-live-date";
export { useMagnetic } from "./lib/use-magnetic";
export { useMounted } from "./lib/use-mounted";
export { usePointerTransform } from "./lib/use-pointer-transform";
export { usePrefersReducedMotion } from "./lib/use-prefers-reduced-motion";
export {
  type ReturnFocusHandlers,
  useReturnFocus,
} from "./lib/use-return-focus";
export {
  type CustomTheme,
  setCustomTheme,
  setThemePreset,
  useThemePreset,
  type UseThemePresetResult,
} from "./lib/use-theme-preset";
export { useViewportBelow } from "./lib/use-viewport-below";
export { cn } from "./lib/utils";
export { cx } from "./lib/cx";
