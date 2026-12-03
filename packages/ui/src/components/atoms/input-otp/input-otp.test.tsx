import { createRef } from "react";

import { fireEvent, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import {
  InputOTP,
  InputOTPGroup,
  InputOTPSeparator,
  InputOTPSlot,
} from "./input-otp";

function Code(properties: React.ComponentProps<typeof InputOTP>) {
  return (
    <InputOTP aria-label="One-time code" maxLength={4} {...properties}>
      <InputOTPGroup>
        <InputOTPSlot index={0} />
        <InputOTPSlot index={1} />
      </InputOTPGroup>
      <InputOTPSeparator />
      <InputOTPGroup>
        <InputOTPSlot index={2} />
        <InputOTPSlot index={3} />
      </InputOTPGroup>
    </InputOTP>
  );
}

function type(input: HTMLElement, value: string) {
  fireEvent.input(input, { target: { value } });
}

const slotTexts = (container: HTMLElement) =>
  [...container.querySelectorAll('[data-slot="otp-input-slot"]')].map(
    (slot) => slot.textContent,
  );

const paste = (input: HTMLElement, text: string) => {
  fireEvent.paste(input, { clipboardData: { getData: () => text } });
};

const cancel = (event: React.ClipboardEvent) => {
  event.preventDefault();
  event.stopPropagation();
};

const renderSlots: React.ComponentProps<typeof InputOTP>["render"] = ({
  slots,
}) => (
  <>
    {slots.map((slot, index) => (
      <span data-testid="piece" key={index}>
        {slot.char ?? slot.placeholderChar ?? "_"}
        {slot.isActive ? "*" : ""}
        {slot.hasFakeCaret ? "|" : ""}
      </span>
    ))}
  </>
);

const pieces = () => screen.getAllByTestId("piece").map((p) => p.textContent);

it("InputOTP renders the input with length, merges both class names on the wrapper, and keeps group children and separator", () => {
  const { container } = render(
    <InputOTP className="extra" containerClassName="wrapper" maxLength={6}>
      <InputOTPGroup>
        <span>slot-a</span>
        <span>slot-b</span>
      </InputOTPGroup>
      <InputOTPSeparator />
    </InputOTP>,
  );
  const input = container.querySelector("input");
  expect(input).toHaveAttribute("maxlength", "6");
  const wrapper = input?.parentElement;
  expect(wrapper).toHaveClass("extra", "wrapper", "flex", "items-center");
  expect(screen.getByText("slot-a")).toBeInTheDocument();
  expect(screen.getByText("slot-b")).toBeInTheDocument();
  expect(screen.getByRole("separator", { hidden: true })).toBeInTheDocument();
});

describe("InputOTP accessibility", () => {
  it("exposes one labelled text field and hides the visual slots from assistive technology", () => {
    const { container } = render(<Code />);
    expect(screen.getAllByRole("textbox")).toHaveLength(1);
    expect(
      screen.getByRole("textbox", { name: "One-time code" }),
    ).toBeInTheDocument();
    const visual = [
      ...container.querySelectorAll(
        '[data-slot="otp-input-group"], [data-slot="otp-input-slot"], [role="separator"]',
      ),
    ];
    expect(visual).toHaveLength(7);
    expect(
      visual.every((element) => element.closest('[aria-hidden="true"]')),
    ).toBe(true);
    expect(screen.queryByRole("separator")).not.toBeInTheDocument();
  });

  it("asks for one-time-code autofill and a numeric keyboard by default", () => {
    render(<Code />);
    const input = screen.getByRole("textbox");
    expect(input).toHaveAttribute("autocomplete", "one-time-code");
    expect(input).toHaveAttribute("inputmode", "numeric");
  });

  it("lets a keyword pattern choose its own keyboard and inputMode override it", () => {
    const { rerender } = render(<Code pattern="letters" />);
    expect(screen.getByRole("textbox")).toHaveAttribute("inputmode", "text");
    rerender(<Code inputMode="tel" pattern="letters" />);
    expect(screen.getByRole("textbox")).toHaveAttribute("inputmode", "tel");
  });
});

describe("InputOTP value", () => {
  it("fills the slots while typing and reports every change and completion", () => {
    const onChange = vi.fn();
    const onComplete = vi.fn();
    const { container } = render(
      <Code onChange={onChange} onComplete={onComplete} />,
    );
    const input = screen.getByRole("textbox");

    type(input, "12");
    expect(onChange).toHaveBeenLastCalledWith("12");
    expect(onComplete).not.toHaveBeenCalled();
    expect(slotTexts(container)).toEqual(["1", "2", "", ""]);

    type(input, "1234");
    expect(onChange).toHaveBeenLastCalledWith("1234");
    expect(onComplete).toHaveBeenCalledExactlyOnceWith("1234");
    expect(slotTexts(container)).toEqual(["1", "2", "3", "4"]);
  });

  it("shows a controlled value and leaves the slots alone until the parent updates it", () => {
    const onChange = vi.fn();
    const { container, rerender } = render(
      <Code onChange={onChange} value="12" />,
    );
    expect(slotTexts(container)).toEqual(["1", "2", "", ""]);

    type(screen.getByRole("textbox"), "123");
    expect(onChange).toHaveBeenLastCalledWith("123");
    expect(slotTexts(container)).toEqual(["1", "2", "", ""]);

    rerender(<Code onChange={onChange} value="123" />);
    expect(slotTexts(container)).toEqual(["1", "2", "3", ""]);
  });

  it("draws a blinking fake caret in the active empty slot and marks it active", () => {
    const { container } = render(<Code />);
    const input = screen.getByRole("textbox");
    fireEvent.focus(input);
    const [first] = container.querySelectorAll('[data-slot="otp-input-slot"]');
    expect(first).toHaveAttribute("data-active");
    expect(first).toHaveClass("ring-2");
    expect(first?.querySelector(".animate-caret-blink")).not.toBeNull();
  });

  it("renders nothing for a slot index beyond maxLength", () => {
    const { container } = render(
      <InputOTP aria-label="Code" maxLength={1}>
        <InputOTPGroup>
          <InputOTPSlot index={0} />
          <InputOTPSlot index={1} />
        </InputOTPGroup>
      </InputOTP>,
    );
    expect(
      container.querySelectorAll('[data-slot="otp-input-slot"]'),
    ).toHaveLength(1);
  });
});

describe("InputOTP pattern", () => {
  it("accepts any character when no pattern is set, as input-otp did", () => {
    const { container } = render(<Code />);
    type(screen.getByRole("textbox"), "a1-B");
    expect(slotTexts(container)).toEqual(["a", "1", "-", "B"]);
  });

  it("tests a regular expression string against the whole code", () => {
    const onChange = vi.fn();
    const { container } = render(
      <Code onChange={onChange} pattern={String.raw`^\d+$`} />,
    );
    type(screen.getByRole("textbox"), "1a2");
    expect(onChange).not.toHaveBeenCalled();
    expect(slotTexts(container)).toEqual(["", "", "", ""]);
    type(screen.getByRole("textbox"), "12");
    expect(slotTexts(container)).toEqual(["1", "2", "", ""]);
  });

  it.each([
    ["^(?!000)\\d+$", "0001", "1000"],
    ["^[A-Z]{2}\\d+$", "ab12", "AB12"],
  ])(
    "keeps a code only when the whole code matches %s, as input-otp did",
    (pattern, refused, accepted) => {
      const onChange = vi.fn();
      const { container } = render(
        <Code onChange={onChange} pattern={pattern} />,
      );
      type(screen.getByRole("textbox"), refused);
      expect(onChange).not.toHaveBeenCalled();
      expect(slotTexts(container)).toEqual(["", "", "", ""]);
      type(screen.getByRole("textbox"), accepted);
      expect(onChange).toHaveBeenLastCalledWith(accepted);
      expect(slotTexts(container).join("")).toBe(accepted);
    },
  );

  it("always lets a whole-code pattern clear the code", () => {
    const onChange = vi.fn();
    render(<Code onChange={onChange} pattern={String.raw`^\d+$`} />);
    type(screen.getByRole("textbox"), "12");
    type(screen.getByRole("textbox"), "");
    expect(onChange).toHaveBeenLastCalledWith("");
  });

  it("holds a pasted code to the whole-code pattern", () => {
    const { container } = render(<Code pattern={String.raw`^[A-Z]{2}\d+$`} />);
    fireEvent.paste(screen.getByRole("textbox"), {
      clipboardData: { getData: () => "AB12" },
    });
    expect(slotTexts(container)).toEqual(["A", "B", "1", "2"]);
  });

  it("passes keyword and RegExp patterns to ui-sdk unchanged", () => {
    const { container, rerender } = render(<Code pattern="letters" />);
    type(screen.getByRole("textbox"), "ab");
    expect(slotTexts(container)).toEqual(["a", "b", "", ""]);
    type(screen.getByRole("textbox"), "ab1");
    expect(slotTexts(container)).toEqual(["a", "b", "", ""]);

    rerender(<Code pattern={/[A-F\d]/i} />);
    type(screen.getByRole("textbox"), "fz");
    expect(slotTexts(container)).toEqual(["a", "b", "", ""]);
  });

  it("maps textAlign left and right onto ui-sdk's start and end", () => {
    const { rerender } = render(<Code textAlign="right" />);
    expect(screen.getByRole("textbox").style.textAlign).toBe("end");
    rerender(<Code textAlign="left" />);
    expect(screen.getByRole("textbox").style.textAlign).toBe("start");
  });
});

describe("InputOTP element behavior", () => {
  it("points ref at the input and clears it on unmount", () => {
    const reference = createRef<HTMLInputElement>();
    const { unmount } = render(<Code ref={reference} />);
    expect(reference.current).toBe(screen.getByRole("textbox"));
    unmount();
    expect(reference.current).toBeNull();
  });

  it("calls a callback ref with the input", () => {
    const reference = vi.fn();
    render(<Code ref={reference} />);
    expect(reference).toHaveBeenCalledWith(screen.getByRole("textbox"));
  });

  it("disables the input and dims the wrapper", () => {
    render(<Code disabled />);
    const input = screen.getByRole("textbox");
    expect(input).toBeDisabled();
    expect(input.parentElement).toHaveClass("has-[:disabled]:opacity-50");
  });

  it("submits the code under its name", () => {
    render(
      <form aria-label="verify">
        <Code name="code" value="1234" />
      </form>,
    );
    const form = screen.getByRole<HTMLFormElement>("form");
    expect(new FormData(form).get("code")).toBe("1234");
  });
});

const inputOf = (container: HTMLElement) => {
  const input = container.querySelector("input");
  if (!input) {
    throw new Error("The code has no input.");
  }
  return input;
};

type CodeProps = React.ComponentProps<typeof InputOTP>;

describe("InputOTP input attributes", () => {
  const cases: {
    attribute: string;
    expected: string;
    name: string;
    props: CodeProps;
  }[] = [
    {
      attribute: "type",
      expected: "password",
      name: "type",
      props: { type: "password" },
    },
    {
      attribute: "minlength",
      expected: "2",
      name: "minLength",
      props: { minLength: 2 },
    },
    { attribute: "size", expected: "4", name: "size", props: { size: 4 } },
    { attribute: "min", expected: "1", name: "min", props: { min: 1 } },
    { attribute: "max", expected: "9", name: "max", props: { max: 9 } },
    { attribute: "step", expected: "2", name: "step", props: { step: 2 } },
    {
      attribute: "list",
      expected: "codes",
      name: "list",
      props: { list: "codes" },
    },
    {
      attribute: "multiple",
      expected: "",
      name: "multiple",
      props: { multiple: true },
    },
    {
      attribute: "accept",
      expected: "image/*",
      name: "accept",
      props: { accept: "image/*" },
    },
    {
      attribute: "formaction",
      expected: "/verify",
      name: "formAction",
      props: { formAction: "/verify" },
    },
    {
      attribute: "formnovalidate",
      expected: "",
      name: "formNoValidate",
      props: { formNoValidate: true },
    },
    {
      attribute: "enterkeyhint",
      expected: "send",
      name: "enterKeyHint",
      props: { enterKeyHint: "send" },
    },
    {
      attribute: "tabindex",
      expected: "-1",
      name: "tabIndex",
      props: { tabIndex: -1 },
    },
    {
      attribute: "inputmode",
      expected: "email",
      name: "inputMode",
      props: { inputMode: "email" },
    },
    {
      attribute: "spellcheck",
      expected: "true",
      name: "spellCheck",
      props: { spellCheck: true },
    },
    {
      attribute: "aria-placeholder",
      expected: "······",
      name: "placeholder",
      props: { placeholder: "······" },
    },
  ];

  it.each(cases)(
    "puts $name on the real input and not on the wrapper",
    ({ attribute, expected, props }) => {
      const { container } = render(<Code {...props} />);
      const input = inputOf(container);
      expect(input).toHaveAttribute(attribute, expected);
      expect(input.parentElement).not.toHaveAttribute(attribute);
    },
  );

  it("takes an attribute off again, and gives back the one the code had", () => {
    const { container, rerender } = render(<Code minLength={2} size={4} />);
    const input = inputOf(container);
    expect(input).toHaveAttribute("minlength", "2");
    rerender(<Code />);
    expect(input).toHaveAttribute("minlength", "4");
    expect(input).not.toHaveAttribute("size");
  });

  it("keeps the numeric keyboard for a pattern string and lets inputMode change it", () => {
    const { container, rerender } = render(<Code pattern="^[A-Z]+$" />);
    expect(inputOf(container)).toHaveAttribute("inputmode", "numeric");
    rerender(<Code inputMode="url" pattern="^[A-Z]+$" />);
    expect(inputOf(container)).toHaveAttribute("inputmode", "url");
    rerender(<Code pattern="^[A-Z]+$" />);
    expect(inputOf(container)).toHaveAttribute("inputmode", "numeric");
  });

  it("puts data and aria attributes on the input, as input-otp did", () => {
    const { container } = render(
      <Code
        aria-errormessage="problem"
        aria-required="true"
        data-testid="code-input"
      />,
    );
    const input = screen.getByTestId("code-input");
    expect(input).toBe(inputOf(container));
    expect(input).toHaveAttribute("aria-errormessage", "problem");
    expect(input).toHaveAttribute("aria-required", "true");
    expect(input).toHaveAttribute("aria-label", "One-time code");
    expect(input.parentElement).not.toHaveAttribute("aria-required");
  });

  it("keeps the other wrapper attributes on the wrapper", () => {
    const { container } = render(<Code id="code" title="Code" />);
    expect(inputOf(container)).toHaveAttribute("id", "code");
    expect(inputOf(container).parentElement).toHaveAttribute("title", "Code");
  });

  it("runs onSelect when the selection in the input changes", () => {
    const onSelect = vi.fn();
    const { container } = render(<Code onSelect={onSelect} />);
    const input = inputOf(container);
    type(input, "123");
    input.focus();
    input.setSelectionRange(1, 2);
    fireEvent.select(input);
    fireEvent.keyUp(input);
    expect(onSelect).toHaveBeenCalled();
  });
});

describe("InputOTP onComplete", () => {
  it("runs when the parent sets a full code", () => {
    const onComplete = vi.fn();
    const { rerender } = render(<Code onComplete={onComplete} value="123" />);
    expect(onComplete).not.toHaveBeenCalled();
    rerender(<Code onComplete={onComplete} value="1234" />);
    expect(onComplete).toHaveBeenCalledExactlyOnceWith("1234");
  });

  it("does not run for a code that starts full", () => {
    const onComplete = vi.fn();
    render(<Code defaultValue="1234" onComplete={onComplete} />);
    expect(onComplete).not.toHaveBeenCalled();
  });

  it("does not run again while a full code is edited", () => {
    const onComplete = vi.fn();
    render(<Code onComplete={onComplete} />);
    const input = screen.getByRole("textbox");
    type(input, "1234");
    type(input, "1235");
    expect(onComplete).toHaveBeenCalledExactlyOnceWith("1234");
  });

  it("runs again once the code was shortened and filled again", () => {
    const onComplete = vi.fn();
    render(<Code onComplete={onComplete} />);
    const input = screen.getByRole("textbox");
    type(input, "1234");
    type(input, "123");
    type(input, "1236");
    expect(onComplete).toHaveBeenCalledTimes(2);
    expect(onComplete).toHaveBeenLastCalledWith("1236");
  });

  it("does not run when the parent keeps the code short", () => {
    const onComplete = vi.fn();
    render(<Code onComplete={onComplete} value="123" />);
    type(screen.getByRole("textbox"), "1234");
    expect(onComplete).not.toHaveBeenCalled();
  });
});

describe("InputOTP paste", () => {
  it("lets pasteTransformer rewrite the pasted text", () => {
    const onChange = vi.fn();
    const { container } = render(
      <Code
        onChange={onChange}
        pasteTransformer={(text) => text.replace(/^G-/, "")}
      />,
    );
    paste(screen.getByRole("textbox"), "G-1234");
    expect(slotTexts(container)).toEqual(["1", "2", "3", "4"]);
    expect(onChange).toHaveBeenLastCalledWith("1234");
  });

  it("puts the transformed text where the caret is", () => {
    const { container } = render(
      <Code pasteTransformer={(text) => text.toUpperCase()} />,
    );
    const input = screen.getByRole("textbox");
    type(input, "A");
    paste(input, "bc");
    expect(slotTexts(container)).toEqual(["A", "B", "C", ""]);
  });

  it("still calls onPaste", () => {
    const onPaste = vi.fn();
    render(<Code onPaste={onPaste} pasteTransformer={(text) => text} />);
    paste(screen.getByRole("textbox"), "12");
    expect(onPaste).toHaveBeenCalledOnce();
  });

  it("calls onPasteCapture once on a paste with a transformer", () => {
    const onPasteCapture = vi.fn();
    render(
      <Code
        onPasteCapture={onPasteCapture}
        pasteTransformer={(text) => text}
      />,
    );
    paste(screen.getByRole("textbox"), "12");
    expect(onPasteCapture).toHaveBeenCalledOnce();
  });

  it("keeps a transformed paste from an outer onPaste and shows it twice to an outer onPasteCapture", () => {
    const onPaste = vi.fn();
    const onPasteCapture = vi.fn();
    render(
      <div onPaste={onPaste} onPasteCapture={onPasteCapture}>
        <Code pasteTransformer={(text) => text} />
      </div>,
    );
    paste(screen.getByRole("textbox"), "12");
    expect(onPaste).not.toHaveBeenCalled();
    expect(onPasteCapture).toHaveBeenCalledTimes(2);
  });

  it("fills the slots from a plain paste", () => {
    const { container } = render(<Code />);
    paste(screen.getByRole("textbox"), "12-34");
    expect(slotTexts(container)).toEqual(["1", "2", "3", "4"]);
  });

  it("strips spaces and hyphens from transformed text before it counts the length", () => {
    const onComplete = vi.fn();
    const { container } = render(
      <Code onComplete={onComplete} pasteTransformer={(text) => text.trim()} />,
    );
    paste(screen.getByRole("textbox"), " 12-34 ");
    expect(slotTexts(container)).toEqual(["1", "2", "3", "4"]);
    expect(onComplete).toHaveBeenCalledExactlyOnceWith("1234");
  });

  it("replaces a full code with a paste, with or without a transformer", () => {
    const { container, rerender } = render(<Code />);
    const input = screen.getByRole("textbox");
    type(input, "1234");
    paste(input, "5678");
    expect(slotTexts(container)).toEqual(["5", "6", "7", "8"]);
    rerender(<Code pasteTransformer={(text) => text} />);
    paste(input, "9012");
    expect(slotTexts(container)).toEqual(["9", "0", "1", "2"]);
  });

  it("takes the same code from a paste with a transformer as without", () => {
    const pasted = ["1-2", "98765", "  4 3", "A1", ""];
    pasted.forEach((text) => {
      const plain = render(<Code />);
      type(screen.getByRole("textbox"), "56");
      paste(screen.getByRole("textbox"), text);
      const expected = slotTexts(plain.container);
      plain.unmount();
      const transformed = render(<Code pasteTransformer={(t) => t} />);
      type(screen.getByRole("textbox"), "56");
      paste(screen.getByRole("textbox"), text);
      expect(slotTexts(transformed.container)).toEqual(expected);
      transformed.unmount();
    });
  });

  it("lets onPasteCapture cancel a paste, with or without a transformer", () => {
    const { container, rerender } = render(<Code onPasteCapture={cancel} />);
    paste(screen.getByRole("textbox"), "1234");
    rerender(
      <Code onPasteCapture={cancel} pasteTransformer={(text) => text} />,
    );
    paste(screen.getByRole("textbox"), "1234");
    expect(slotTexts(container)).toEqual(["", "", "", ""]);
  });

  it("runs onKeyDown after ui-sdk's input handled the key, so it cannot cancel it", () => {
    const seen: boolean[] = [];
    render(
      <Code
        onKeyDown={(event) => {
          seen.push(event.defaultPrevented);
        }}
      />,
    );
    const input = screen.getByRole("textbox");
    fireEvent.keyDown(input, { key: "Home" });
    expect(seen).toEqual([true]);
  });

  it("ignores a paste while the code is read only, with or without a transformer", () => {
    const onChange = vi.fn();
    const onPaste = vi.fn();
    const { container, rerender } = render(
      <Code onChange={onChange} onPaste={onPaste} readOnly />,
    );
    paste(screen.getByRole("textbox"), "1234");
    rerender(
      <Code
        onChange={onChange}
        onPaste={onPaste}
        pasteTransformer={(text) => text}
        readOnly
      />,
    );
    paste(screen.getByRole("textbox"), "1234");
    expect(slotTexts(container)).toEqual(["", "", "", ""]);
    expect(onChange).not.toHaveBeenCalled();
    expect(onPaste).toHaveBeenCalledTimes(2);
  });
});

describe("InputOTP render", () => {
  it("draws the slots itself, with the state of each one", () => {
    render(<Code render={renderSlots} />);
    const input = screen.getByRole("textbox");
    expect(pieces()).toEqual(["_", "_", "_", "_"]);
    fireEvent.focus(input);
    expect(pieces()).toEqual(["_*|", "_", "_", "_"]);
    type(input, "12");
    const [first, second] = pieces();
    expect(first).toMatch(/^1/);
    expect(second).toMatch(/^2/);
  });

  it("shows the placeholder characters of an empty code", () => {
    render(<Code placeholder="abcd" render={renderSlots} />);
    expect(pieces()).toEqual(["a", "b", "c", "d"]);
    type(screen.getByRole("textbox"), "1");
    expect(pieces()).toEqual(["1", "_", "_", "_"]);
  });

  it("tells whether the input has focus or the pointer is over it", () => {
    const seen = vi.fn();
    render(
      <Code
        render={(state) => {
          seen(state.isFocused, state.isHovering);
          return <span data-testid="piece" />;
        }}
      />,
    );
    const input = screen.getByRole("textbox");
    fireEvent.focus(input);
    expect(seen).toHaveBeenLastCalledWith(true, false);
    fireEvent.mouseOver(input);
    expect(seen).toHaveBeenLastCalledWith(true, true);
    fireEvent.mouseLeave(input.parentElement ?? input);
    expect(seen).toHaveBeenLastCalledWith(true, false);
    fireEvent.blur(input);
    expect(seen).toHaveBeenLastCalledWith(false, false);
  });

  it("does not report hovering while disabled", () => {
    const seen = vi.fn();
    render(
      <Code
        disabled
        render={(state) => {
          seen(state.isHovering);
          return <span data-testid="piece" />;
        }}
      />,
    );
    fireEvent.mouseOver(screen.getByRole("textbox"));
    expect(seen).toHaveBeenLastCalledWith(false);
  });
});

describe("InputOTP no-script fallback", () => {
  const html = (props: CodeProps = {}) => renderToString(<Code {...props} />);

  it("ships a no-script style that shows the input, as input-otp did", () => {
    expect(html()).toMatch(
      /<noscript><style>[^<]*\[data-slot="otp-input-control"\][^<]*<\/style><\/noscript>/,
    );
  });

  it("takes your own style, or none with null", () => {
    expect(html({ noScriptCSSFallback: "input{color:red}" })).toContain(
      "<noscript><style>input{color:red}</style></noscript>",
    );
    expect(html({ noScriptCSSFallback: null })).not.toContain("<noscript>");
  });

  it("puts the nonce on the style", () => {
    expect(html({ nonce: "abc" })).toContain('<style nonce="abc">');
  });
});

it("puts style on the wrapper, not on the input", () => {
  const { container } = render(<Code style={{ color: "red" }} />);
  expect(container.firstElementChild).toHaveStyle({ color: "rgb(255, 0, 0)" });
  expect(inputOf(container).style.color).not.toBe("red");
});

describe("InputOTP server HTML", () => {
  const html = (props: CodeProps = {}) =>
    renderToString(<Code {...props} />).toLowerCase();

  it("asks for the numeric keyboard before any script runs", () => {
    expect(renderToString(<InputOTP maxLength={6} />).toLowerCase()).toContain(
      'inputmode="numeric"',
    );
    expect(html()).toContain('inputmode="numeric"');
    expect(html({ pattern: "^[A-Z]+$" })).toContain('inputmode="numeric"');
  });

  it("lets a keyword pattern and an inputMode ui-sdk knows choose the keyboard", () => {
    expect(html({ pattern: "letters" })).toContain('inputmode="text"');
    expect(html({ inputMode: "tel" })).toContain('inputmode="tel"');
    expect(html({ inputMode: "decimal" })).toContain('inputmode="decimal"');
    expect(html({ inputMode: "none", pattern: "letters" })).toContain(
      'inputmode="none"',
    );
  });

  it.each(["email", "search", "url"] as const)(
    "puts inputMode %s on the input after the first render",
    (inputMode) => {
      expect(html({ inputMode })).not.toContain(`inputmode="${inputMode}"`);
      const { container } = render(<Code inputMode={inputMode} />);
      expect(inputOf(container)).toHaveAttribute("inputmode", inputMode);
    },
  );

  it("follows inputMode as it moves between the two kinds", () => {
    const { container, rerender } = render(<Code inputMode="tel" />);
    const keyboards = (
      ["email", "tel", "search", "url", "decimal", undefined] as const
    ).map((inputMode) => {
      rerender(<Code inputMode={inputMode} />);
      return inputOf(container).getAttribute("inputmode");
    });
    expect(keyboards).toEqual([
      "email",
      "tel",
      "search",
      "url",
      "decimal",
      "numeric",
    ]);
  });

  it("tells translators to leave the code alone", () => {
    expect(html()).toContain('translate="no"');
    const { container } = render(<Code />);
    expect(container.firstElementChild).toHaveAttribute("translate", "no");
  });
});

describe("InputOTP password managers", () => {
  it("keeps the input as wide as the code with pushPasswordManagerStrategy none", () => {
    const { container, rerender } = render(<Code />);
    expect(container.firstElementChild?.className).not.toContain(
      "otp-input-control",
    );
    rerender(<Code pushPasswordManagerStrategy="none" />);
    expect(container.firstElementChild?.className).toContain(
      "[&>[data-slot=otp-input-control]]:!w-full",
    );
    expect(container.firstElementChild?.className).toContain(
      "[&>[data-slot=otp-input-control]]:![clip-path:none]",
    );
  });

  it("leaves the wrapper alone with increase-width, the default", () => {
    const { container } = render(
      <Code pushPasswordManagerStrategy="increase-width" />,
    );
    expect(container.firstElementChild?.className).not.toContain(
      "otp-input-control",
    );
  });
});

describe("InputOTPSlot div props", () => {
  it("takes the div props input-otp's slot took", () => {
    const onSelect = vi.fn();
    const { container } = render(
      <InputOTP aria-label="Code" maxLength={2}>
        <InputOTPGroup>
          <InputOTPSlot
            defaultValue="x"
            index={0}
            onChange={vi.fn()}
            onSelect={onSelect}
          />
        </InputOTPGroup>
      </InputOTP>,
    );
    const slot = container.querySelector('[data-slot="otp-input-slot"]');
    expect(slot).not.toHaveAttribute("defaultvalue");
    if (slot) {
      fireEvent.select(slot);
    }
    expect(slot?.tagName).toBe("DIV");
  });
});
