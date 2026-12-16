"use client";

import * as React from "react";

import {
  OTPInput,
  OTPInputGroup,
  OTPInputSeparator,
  OTPInputSlot,
  type OTPInputSlotState,
  type OTPInputState,
} from "@ui-sdk/react/otp-input";
import { Dot } from "lucide-react";

import { named } from "../../../lib/named";
import type { NarrowPartProps } from "../../../lib/ui-sdk";
import { cn } from "../../../lib/utils";

type SdkProps = React.ComponentProps<typeof OTPInput>;
type SdkPattern = NonNullable<SdkProps["pattern"]>;
type ChangeDetails = Parameters<NonNullable<SdkProps["onValueChange"]>>[1];
type SdkInputMode = NonNullable<SdkProps["inputMode"]>;
type TextAlign = "center" | "end" | "left" | "right" | "start";
type Keyword = "alphanumeric" | "digits" | "letters";

/** What `input-otp` told a custom `render` about one slot. */
type InputOTPRenderSlot = {
  char: null | string;
  hasFakeCaret: boolean;
  isActive: boolean;
  placeholderChar: null | string;
};

/** What `input-otp` gave a custom `render`: every slot and the state of the field. */
type InputOTPRenderProps = {
  isFocused: boolean;
  isHovering: boolean;
  slots: InputOTPRenderSlot[];
};

/**
 * The attributes of a text field that the real `<input>` takes. ui-sdk's root
 * is a `<div>`, so `InputOTP` copies these onto the input.
 */
const INPUT_ATTRIBUTES = [
  "accept",
  "alt",
  "autoCapitalize",
  "autoCorrect",
  "capture",
  "checked",
  "enterKeyHint",
  "formAction",
  "formEncType",
  "formMethod",
  "formNoValidate",
  "formTarget",
  "height",
  "inputMode",
  "list",
  "max",
  "min",
  "minLength",
  "multiple",
  "size",
  "spellCheck",
  "src",
  "step",
  "tabIndex",
  "type",
  "width",
] as const;

type InputAttributeName = (typeof INPUT_ATTRIBUTES)[number];

const KEYWORDS: ReadonlySet<string> = new Set<Keyword>([
  "alphanumeric",
  "digits",
  "letters",
]);
const SDK_INPUT_MODES: ReadonlySet<string> = new Set<SdkInputMode>([
  "decimal",
  "none",
  "numeric",
  "tel",
  "text",
]);
const SDK_ARIA_PROPS = new Set([
  "aria-describedby",
  "aria-invalid",
  "aria-label",
  "aria-labelledby",
]);
const ATTRIBUTE_NAMES: ReadonlySet<string> = new Set(INPUT_ATTRIBUTES);
const WRITTEN_OUT = /^(?:aria|data)-/;
const ANY_CHARACTER = /[\S\s]/;
// ui-sdk's own default length; slots past `maxLength` render nothing.
const DEFAULT_MAX_LENGTH = 6;
const MaxLengthContext =
  /* @__PURE__ */ React.createContext(DEFAULT_MAX_LENGTH);

const SDK_TEXT_ALIGN: Record<TextAlign, "center" | "end" | "start"> = {
  center: "center",
  end: "end",
  left: "start",
  right: "end",
  start: "start",
};

/**
 * ui-sdk widens the input by a fixed 40px next to a password-manager badge;
 * these keep it as wide as the slots, over its inline style.
 */
const KEEP_INPUT_WIDTH =
  "[&>[data-slot=otp-input-control]]:!w-full [&>[data-slot=otp-input-control]]:![clip-path:none]";

/** What input-otp showed without JavaScript, aimed at ui-sdk's input. */
const NO_SCRIPT_CSS = `
[data-slot="otp-input-control"] {
  --nojs-bg: white !important;
  --nojs-fg: black !important;

  background-color: var(--nojs-bg) !important;
  color: var(--nojs-fg) !important;
  -webkit-text-fill-color: var(--nojs-fg) !important;
  caret-color: var(--nojs-fg) !important;
  letter-spacing: .25em !important;
  text-align: center !important;
  border: 1px solid var(--nojs-fg) !important;
  border-radius: 4px !important;
  width: 100% !important;
}
@media (prefers-color-scheme: dark) {
  [data-slot="otp-input-control"] {
    --nojs-bg: black !important;
    --nojs-fg: white !important;
  }
}`;

type InputOTPProps = Omit<
  NarrowPartProps<SdkProps>,
  "inputMode" | "onValueChange" | "onValueCommit" | "pattern" | "textAlign"
> &
  Pick<
    React.ComponentProps<"input">,
    Exclude<InputAttributeName, "formAction">
  > & {
    /** Class names for the wrapper element (the root). Merged with `className`. */
    containerClassName?: string;
    /**
     * Where the form posts when this input submits it. Takes a URL string. A
     * function (a React 19 action) is not supported: React cannot attach it
     * after the render.
     */
    formAction?: string;
    /** Nonce for the no-script `<style>` tag. */
    nonce?: string;
    /**
     * CSS shown when JavaScript is off, which makes the input visible. `null`
     * leaves it out; a string replaces the default.
     */
    noScriptCSSFallback?: null | string;
    /** Runs with the whole code on every change. */
    onChange?: (value: string) => void;
    /**
     * Runs with the whole code once it goes from short to full, typed or set by
     * the parent. Editing a code that is already full does not run it again.
     */
    onComplete?: (value: string) => void;
    /** Runs when the selection in the input changes. */
    onSelect?: React.ReactEventHandler<HTMLDivElement>;
    /** Rewrites pasted text, like to strip a prefix, before it goes in. */
    pasteTransformer?: (pasted: string) => string;
    /**
     * Which characters a code accepts: `"digits"`, `"letters"`, `"alphanumeric"`,
     * a `RegExp` that each character must match, or a regular expression string
     * such as `"^\d+$"`, which the whole code has to match. Without a pattern,
     * any character works.
     */
    pattern?: SdkPattern | (string & {});
    /** One character per slot, shown while the code is empty. */
    placeholder?: string;
    /**
     * `"increase-width"` (the default) lets the input grow past the slots so a
     * password manager's badge does not cover the last one; `"none"` keeps it
     * as wide as the slots.
     */
    pushPasswordManagerStrategy?: "increase-width" | "none";
    ref?: React.Ref<HTMLInputElement>;
    /** Draws the slots in place of `children`, from the state of each one. */
    render?: (props: InputOTPRenderProps) => React.ReactNode;
    /** `"left"` and `"right"` mean the same as `"start"` and `"end"`. */
    textAlign?: TextAlign;
  };

const isKeyword = (value: string): value is Keyword => KEYWORDS.has(value);

/** ui-sdk puts these on the input itself; `email`, `url` and `search` it does not know. */
const isSdkInputMode = (
  mode: InputOTPProps["inputMode"],
): mode is SdkInputMode => mode !== undefined && SDK_INPUT_MODES.has(mode);

const wholeCodePattern = (pattern: InputOTPProps["pattern"]) =>
  typeof pattern === "string" && !isKeyword(pattern)
    ? new RegExp(pattern)
    : undefined;

const sdkPatternOf = (pattern: InputOTPProps["pattern"]): SdkPattern =>
  pattern === undefined || (typeof pattern === "string" && !isKeyword(pattern))
    ? ANY_CHARACTER
    : pattern;

/**
 * Runs `onComplete` when the code goes from short to full, whether the user
 * typed it or the parent set it, which is when input-otp ran it.
 */
function useComplete(
  code: string,
  maxLength: number,
  onComplete: ((value: string) => void) | undefined,
) {
  const previous = React.useRef<string | undefined>(undefined);
  React.useEffect(() => {
    const before = previous.current;
    previous.current = code;
    if (
      before !== undefined &&
      before !== code &&
      before.length < maxLength &&
      code.length === maxLength
    ) {
      onComplete?.(code);
    }
  }, [code, maxLength, onComplete]);
}

type CodeOptions = Pick<
  InputOTPProps,
  "defaultValue" | "onChange" | "onComplete" | "pattern" | "value"
> & { maxLength: number };

/**
 * The pattern ui-sdk gets, the change handler that also holds the whole code to
 * a regular expression string, and the keyboard a string pattern asks for.
 */
function useCode({
  defaultValue,
  maxLength,
  onChange,
  onComplete,
  pattern,
  value,
}: CodeOptions) {
  const [typed, setTyped] = React.useState(defaultValue ?? "");
  const whole = React.useMemo(() => wholeCodePattern(pattern), [pattern]);
  useComplete(value ?? typed, maxLength, onComplete);

  const handleValueChange = React.useCallback(
    (next: string, details: ChangeDetails) => {
      if (next !== "" && whole && !whole.test(next)) {
        details.cancel();
        return;
      }
      setTyped(next);
      onChange?.(next);
    },
    [onChange, whole],
  );

  const sdkPattern = sdkPatternOf(pattern);
  return {
    handleValueChange,
    inputMode: sdkPattern === pattern ? undefined : ("numeric" as const),
    pattern: sdkPattern,
  };
}

const attributeText = (name: string, value: unknown) => {
  if (typeof value === "string") {
    return value;
  }
  if (typeof value === "number") {
    return String(value);
  }
  if (typeof value === "boolean") {
    return WRITTEN_OUT.test(name) || name === "spellCheck"
      ? String(value)
      : value
        ? ""
        : undefined;
  }
  return;
};

const isInputProperty = (name: string) =>
  ATTRIBUTE_NAMES.has(name) ||
  (WRITTEN_OUT.test(name) && !SDK_ARIA_PROPS.has(name));

/** Splits the props ui-sdk's `<div>` would swallow from the ones that stay. */
function splitInputProps(props: object) {
  const entries = Object.entries(props);
  return {
    input: Object.fromEntries<unknown>(
      entries.filter(([name]) => isInputProperty(name)),
    ),
    rest: Object.fromEntries<unknown>(
      entries.filter(([name]) => !isInputProperty(name)),
    ),
  };
}

const wantedAttributes = (attributes: Record<string, unknown>) =>
  new Map(
    Object.entries(attributes).flatMap(([name, value]) => {
      const text = attributeText(name, value);
      return text === undefined ? [] : [[name.toLowerCase(), text] as const];
    }),
  );

/** An attribute `InputOTP` set on the input, and what the input had before. */
type SavedAttribute = { applied: string; original: null | string };

/**
 * Copies attributes onto the real `<input>` after every render. ui-sdk's root
 * is a `<div>` that keeps everything else, and its input takes `id`,
 * `autoFocus` and four `aria-*` props, nothing more. An attribute the code
 * already had comes back when the prop goes, unless ui-sdk wrote it again in
 * the meantime. `ref` points at the real input, as in 0.3.0, not at the
 * `<div>` root.
 */
function useInputAttributes(
  reference: React.Ref<HTMLInputElement> | undefined,
  attributes: Record<string, unknown>,
) {
  const root = React.useRef<HTMLDivElement | null>(null);
  const saved = React.useRef(new Map<string, SavedAttribute>());

  React.useLayoutEffect(() => {
    const input = root.current?.querySelector("input");
    if (!input) {
      return;
    }
    const wanted = wantedAttributes(attributes);
    [...saved.current]
      .filter(([name]) => !wanted.has(name))
      .forEach(([name, { applied, original }]) => {
        saved.current.delete(name);
        if (input.getAttribute(name) !== applied) {
          return;
        }
        if (original === null) {
          input.removeAttribute(name);
        } else {
          input.setAttribute(name, original);
        }
      });
    wanted.forEach((text, name) => {
      const current = input.getAttribute(name);
      const before = saved.current.get(name);
      saved.current.set(name, {
        applied: text,
        original: before?.applied === current ? before.original : current,
      });
      if (current !== text) {
        input.setAttribute(name, text);
      }
    });
  });

  React.useImperativeHandle<HTMLInputElement | null, HTMLInputElement | null>(
    reference,
    () => root.current?.querySelector("input") ?? null,
    [],
  );
  return root;
}

/** Everything `InputOTP` sets aside from the props ui-sdk already takes. */
function useInputProps(
  reference: React.Ref<HTMLInputElement> | undefined,
  props: object,
  extra: Record<string, unknown>,
) {
  const { input, rest } = splitInputProps(props);
  const root = useInputAttributes(reference, { ...input, ...extra });
  return { rest, root };
}

const rootClassName = (
  strategy: InputOTPProps["pushPasswordManagerStrategy"],
  ...classNames: (string | undefined)[]
) =>
  cn(
    "flex items-center gap-2 has-[:disabled]:opacity-50 [&>input:disabled]:cursor-not-allowed",
    strategy === "none" && KEEP_INPUT_WIDTH,
    ...classNames,
  );

type PasteHandlers = Pick<
  React.ComponentProps<"div">,
  "onPaste" | "onPasteCapture"
>;

/** The pastes `pasteInto` made, which `usePaste` must not take a second time. */
const handedOver = new WeakSet<Event>();

/**
 * Hands `text` to ui-sdk's own paste handler on the input, as if it came from
 * the clipboard. A transformed paste then follows the rules of a plain one:
 * ui-sdk drops spaces and hyphens, swaps in a code as long as the field,
 * trims the rest to `maxLength`, and skips an input that is `readOnly` or
 * disabled.
 * The event does not bubble, so `onPaste` does not hear it twice.
 */
function pasteInto(input: HTMLInputElement, text: string) {
  const event = new Event("paste", { cancelable: true });
  Object.defineProperty(event, "clipboardData", {
    value: { getData: (type: string) => (type === "text/plain" ? text : "") },
  });
  handedOver.add(event);
  input.dispatchEvent(event);
}

/**
 * With a `pasteTransformer`, takes the paste before ui-sdk's own handler on
 * the input sees it, which stops it reaching `onPaste`, so that runs here.
 */
function usePaste(
  transformer: InputOTPProps["pasteTransformer"],
  { onPaste, onPasteCapture }: PasteHandlers,
): PasteHandlers {
  if (!transformer) {
    return { onPaste, onPasteCapture };
  }
  const capture = (event: React.ClipboardEvent<HTMLDivElement>) => {
    if (handedOver.has(event.nativeEvent)) {
      return;
    }
    onPasteCapture?.(event);
    const input = event.target;
    if (event.isPropagationStopped() || !(input instanceof HTMLInputElement)) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    pasteInto(input, transformer(event.clipboardData.getData("text/plain")));
    onPaste?.(event);
  };
  return { onPaste, onPasteCapture: capture };
}

type HoverHandlers = Pick<
  React.ComponentProps<"div">,
  "onMouseLeave" | "onMouseOver"
>;

/** Tracks the pointer for `render`, which input-otp told about it. */
function useHover(
  enabled: boolean,
  { onMouseLeave, onMouseOver }: HoverHandlers,
) {
  const [hovering, setHovering] = React.useState(false);
  if (!enabled) {
    return { handlers: { onMouseLeave, onMouseOver }, hovering: false };
  }
  return {
    handlers: {
      onMouseLeave: (event: React.MouseEvent<HTMLDivElement>) => {
        setHovering(false);
        onMouseLeave?.(event);
      },
      onMouseOver: (event: React.MouseEvent<HTMLDivElement>) => {
        setHovering(true);
        onMouseOver?.(event);
      },
    },
    hovering,
  };
}

const renderChildren =
  (
    render: NonNullable<InputOTPProps["render"]>,
    placeholder: string | undefined,
    hovering: boolean,
  ) =>
  (state: OTPInputState) =>
    render({
      isFocused: state.focused,
      isHovering: hovering && !state.disabled,
      slots: state.slots.map((slot, index) => ({
        char: slot.char,
        hasFakeCaret: slot.hasFakeCaret,
        isActive: slot.active,
        placeholderChar:
          state.value === "" ? (placeholder?.[index] ?? null) : null,
      })),
    });

type Content = ((state: OTPInputState) => React.ReactNode) | React.ReactNode;

const noScriptStyle = (css: null | string, nonce: string | undefined) =>
  css === null ? null : (
    <noscript>
      <style nonce={nonce}>{css}</style>
    </noscript>
  );

/** Puts the no-script style inside the root, where it cannot shift a sibling's spacing. */
const withFallback = (content: Content, fallback: React.ReactNode) =>
  typeof content === "function" ? (
    (state: OTPInputState) => (
      <>
        {content(state)}
        {fallback}
      </>
    )
  ) : (
    <>
      {content}
      {fallback}
    </>
  );

function CodeInput({
  children,
  className,
  containerClassName,
  defaultValue,
  inputMode,
  maxLength = DEFAULT_MAX_LENGTH,
  nonce,
  noScriptCSSFallback = NO_SCRIPT_CSS,
  onChange,
  onComplete,
  pasteTransformer,
  pattern,
  placeholder,
  pushPasswordManagerStrategy,
  ref: reference,
  render,
  textAlign,
  value,
  ...others
}: InputOTPProps) {
  const code = useCode({
    defaultValue,
    maxLength,
    onChange,
    onComplete,
    pattern,
    value,
  });
  const hover = useHover(render !== undefined, others);
  const paste = usePaste(pasteTransformer, others);
  const keyboard = inputMode ?? code.inputMode;
  const sdkKeyboard = isSdkInputMode(keyboard) ? keyboard : undefined;
  const { rest, root } = useInputProps(reference, others, {
    "aria-placeholder": placeholder,
    inputMode: sdkKeyboard === undefined ? keyboard : undefined,
  });

  return (
    <MaxLengthContext value={maxLength}>
      <OTPInput
        className={rootClassName(
          pushPasswordManagerStrategy,
          containerClassName,
          className,
        )}
        defaultValue={defaultValue}
        inputMode={sdkKeyboard}
        maxLength={maxLength}
        onValueChange={code.handleValueChange}
        pattern={code.pattern}
        ref={root}
        textAlign={textAlign ? SDK_TEXT_ALIGN[textAlign] : undefined}
        translate="no"
        value={value}
        {...rest}
        {...hover.handlers}
        {...paste}
      >
        {withFallback(
          render
            ? renderChildren(render, placeholder, hover.hovering)
            : children,
          noScriptStyle(noScriptCSSFallback, nonce),
        )}
      </OTPInput>
    </MaxLengthContext>
  );
}

const InputOTP = /* @__PURE__ */ named("InputOTP", CodeInput);

const InputOTPGroup = /* @__PURE__ */ named(
  "InputOTPGroup",
  ({
    className,
    ref,
    ...props
  }: NarrowPartProps<React.ComponentProps<typeof OTPInputGroup>>) => (
    <OTPInputGroup
      className={cn("flex items-center", className)}
      ref={ref}
      {...props}
    />
  ),
);

const slotContent = ({ char, hasFakeCaret }: OTPInputSlotState) => (
  <>
    {char}
    {hasFakeCaret ? (
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
        <div className="h-4 w-px animate-caret-blink bg-foreground duration-1000 motion-reduce:animate-none" />
      </div>
    ) : null}
  </>
);

const InputOTPSlot = /* @__PURE__ */ named(
  "InputOTPSlot",
  ({
    className,
    index,
    ref,
    ...props
  }: NarrowPartProps<React.ComponentProps<typeof OTPInputSlot>> &
    Pick<
      React.ComponentProps<"div">,
      "defaultValue" | "onChange" | "onSelect"
    >) => {
    const maxLength = React.use(MaxLengthContext);

    if (index >= maxLength) {
      return null;
    }

    const slotClassName = ({ active }: OTPInputSlotState) =>
      cn(
        "relative flex size-10 items-center justify-center border-y border-r border-input text-sm transition-all first:rounded-l-md first:border-l last:rounded-r-md",
        active && "z-10 ring-2 ring-ring ring-offset-background",
        className,
      );

    return (
      <OTPInputSlot
        className={slotClassName}
        index={index}
        ref={ref}
        {...props}
      >
        {slotContent}
      </OTPInputSlot>
    );
  },
);

const InputOTPSeparator = /* @__PURE__ */ named(
  "InputOTPSeparator",
  ({
    ref,
    ...props
  }: NarrowPartProps<React.ComponentProps<typeof OTPInputSeparator>>) => (
    <OTPInputSeparator ref={ref} role="separator" {...props}>
      <Dot />
    </OTPInputSeparator>
  ),
);

export type { InputOTPRenderProps, InputOTPRenderSlot };
export { InputOTP, InputOTPGroup, InputOTPSeparator, InputOTPSlot };
