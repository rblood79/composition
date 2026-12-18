import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import {
  Input,
  InputContext,
  TextField,
  useSlottedContext,
  type InputProps,
  type TextFieldProps,
} from "react-aria-components";
import {
  catalogOtpCode,
  catalogOtpConfig,
  catalogOtpDigits,
} from "../document/otpInput";

interface OtpOptions {
  maxLength?: number;
  pattern?: string;
  customPattern?: string;
  form?: string;
  textAlign?: CSSProperties["textAlign"];
}

const OtpOptionsContext = createContext<
  OtpOptions & {
    resetExternalForm?: () => void;
    changeCode?: (value: string) => void;
  }
>({});

export function OtpTextField({
  value,
  defaultValue,
  onChange,
  maxLength,
  pattern,
  customPattern,
  form,
  textAlign,
  autoComplete,
  inputMode,
  initialCode,
  ...props
}: TextFieldProps & OtpOptions & { initialCode?: string }) {
  const options = { maxLength, pattern, customPattern, form, textAlign };
  const { length, pattern: mode, characterClass } = catalogOtpConfig(options);
  const [uncontrolled, setUncontrolled] = useState(() =>
    catalogOtpCode(defaultValue, options),
  );
  const changeCode = (raw: string) => {
    const code = catalogOtpCode(raw, options);
    if (value === undefined) setUncontrolled(code);
    onChange?.(code);
  };
  return (
    <OtpOptionsContext.Provider
      value={{
        ...options,
        resetExternalForm: () => changeCode(initialCode ?? ""),
        changeCode,
      }}
    >
      <TextField
        {...props}
        value={catalogOtpCode(
          value === undefined ? uncontrolled : value,
          options,
        )}
        onChange={changeCode}
        type="text"
        inputMode={inputMode ?? (mode === "digits" ? "numeric" : "text")}
        autoComplete={autoComplete ?? "one-time-code"}
        maxLength={length}
        pattern={`${characterClass}{${length}}`}
      />
    </OtpOptionsContext.Provider>
  );
}

export function OtpCodeInput({
  "data-catalog-id": catalogId,
  style,
  ...props
}: InputProps & { "data-catalog-id"?: string; style?: CSSProperties }) {
  const context = useSlottedContext(InputContext);
  const options = useContext(OtpOptionsContext);
  const ref = useRef<HTMLInputElement>(null);
  const pastedSelection = useRef<{ code: string; caret: number } | null>(null);
  const cellsRef = useRef<HTMLDivElement>(null);
  const [selection, setSelection] = useState<number | null>(null);
  const cells = catalogOtpDigits(context?.value, options);
  const active =
    selection === null ? null : Math.min(selection, cells.length - 1);
  const { form, resetExternalForm } = options;
  useLayoutEffect(() => {
    const pending = pastedSelection.current;
    const input = ref.current;
    if (!pending || !input) return;
    pastedSelection.current = null;
    if (
      input.value === pending.code &&
      input.ownerDocument.activeElement === input
    )
      input.setSelectionRange(pending.caret, pending.caret);
  }, [context?.value]);
  useEffect(() => {
    const input = ref.current;
    const owner = input?.form;
    // A sibling form needs to reset this controlled value explicitly.
    if (
      !form ||
      !input ||
      !owner ||
      owner.contains(input) ||
      !resetExternalForm
    )
      return;
    owner.addEventListener("reset", resetExternalForm);
    return () => owner.removeEventListener("reset", resetExternalForm);
  }, [form, resetExternalForm]);
  return (
    <div data-catalog-id={catalogId} data-otp-control="" style={style}>
      <div ref={cellsRef} data-otp-cells="" aria-hidden="true">
        {cells.map((digit, index) => (
          <span
            data-otp-cell=""
            data-otp-active={active === index || undefined}
            data-otp-caret={active === index && !digit ? true : undefined}
            key={index}
          >
            {digit}
          </span>
        ))}
      </div>
      <Input
        {...props}
        ref={ref}
        form={options.form}
        style={{ textAlign: options.textAlign }}
        onFocus={(event) => {
          setSelection(event.currentTarget.selectionStart);
          props.onFocus?.(event);
        }}
        onBlur={(event) => {
          setSelection(null);
          props.onBlur?.(event);
        }}
        onSelect={(event) => {
          setSelection(event.currentTarget.selectionStart);
          props.onSelect?.(event);
        }}
        onClick={(event) => {
          props.onClick?.(event);
          const input = event.currentTarget;
          if (
            event.defaultPrevented ||
            event.detail !== 1 ||
            event.shiftKey ||
            input.readOnly
          )
            return;
          const cells = cellsRef.current?.children;
          if (!cells) return;
          const index = Array.from(cells).findIndex((cell) => {
            const { left, right } = cell.getBoundingClientRect();
            return event.clientX >= left && event.clientX < right;
          });
          if (index >= 0) {
            const start = Math.min(index, input.value.length);
            input.setSelectionRange(
              start,
              Math.min(start + 1, input.value.length),
            );
            setSelection(start);
          }
        }}
        onPaste={(event) => {
          props.onPaste?.(event);
          const input = event.currentTarget;
          if (
            event.defaultPrevented ||
            input.readOnly ||
            input.disabled ||
            !options.changeCode
          )
            return;
          const raw = event.clipboardData.getData("text/plain");
          const text = catalogOtpCode(raw, options);
          if (raw === text) return;
          // The browser applies maxlength before its input event. Filter the
          // clipboard first so a formatted code can fill all its cells.
          event.preventDefault();
          const start = input.selectionStart ?? input.value.length;
          const end = input.selectionEnd ?? start;
          const { length } = catalogOtpConfig(options);
          const inserted = text.slice(
            0,
            length - input.value.length + end - start,
          );
          const code =
            input.value.slice(0, start) + inserted + input.value.slice(end);
          const caret = start + inserted.length;
          if (code === input.value) {
            input.setSelectionRange(caret, caret);
            return;
          }
          pastedSelection.current = { code, caret };
          options.changeCode(code);
        }}
      />
    </div>
  );
}
