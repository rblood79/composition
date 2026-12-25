import {
  cloneElement,
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactElement,
} from "react";
import {
  Input,
  TextField,
  type ButtonProps,
  type InputProps,
  type TextFieldProps,
} from "react-aria-components";
import { useComponentStrings } from "../../i18n/componentStrings";
import { overScopeProps } from "./racSlotScope";

export { PASSWORD_VISIBILITY_SLOT } from "./passwordVisibilitySlot";
/** The button's glyph names the action it takes: show while hidden, hide while shown. */
const SHOW_ICON = "eye";
const HIDE_ICON = "eye-off";

/**
 * Whether the password is shown, for the Icon inside its button — the button's Icon is a node of its
 * own (a lazy node renderer), so the glyph is swapped where it is drawn (`usePasswordGlyphName`).
 */
const PasswordGlyphContext = createContext<boolean>(false);

/** The glyph name an Icon draws: `eye` becomes `eye-off` inside a password button while it is shown. */
export function usePasswordGlyphName(name: string): string {
  const visible = useContext(PasswordGlyphContext);
  return visible && name === SHOW_ICON ? HIDE_ICON : name;
}

const PasswordVisibilityContext = createContext<{
  visible: boolean;
  setVisible: (visible: boolean) => void;
  disabled: boolean;
} | null>(null);

export function PasswordTextField(props: TextFieldProps) {
  const [visible, setVisible] = useState(false);
  return (
    <PasswordVisibilityContext.Provider
      value={{ visible, setVisible, disabled: props.isDisabled === true }}
    >
      <TextField {...props} />
    </PasswordVisibilityContext.Provider>
  );
}

export function PasswordVisibilityInput(props: InputProps) {
  const state = useContext(PasswordVisibilityContext);
  const inputRef = useRef<HTMLInputElement>(null);
  const setVisible = state?.setVisible;
  useEffect(() => {
    const form = inputRef.current?.form;
    if (!form || !setVisible) return;
    const reset = () => setVisible(false);
    form.addEventListener("reset", reset);
    return () => form.removeEventListener("reset", reset);
  }, [setVisible]);

  return (
    <Input
      {...props}
      ref={inputRef}
      type={state?.visible ? "text" : props.type}
    />
  );
}

export function PasswordVisibilityButton({
  element: button,
  ...rest
}: { element: ReactElement } & Record<string, unknown>) {
  const state = useContext(PasswordVisibilityContext);
  const t = useComponentStrings();
  if (!state) return null;

  const element = button as ReactElement<ButtonProps>;
  const forwarded = overScopeProps(element, rest) as ButtonProps;
  return (
    <PasswordGlyphContext.Provider value={state.visible}>
      {cloneElement(element, {
        ...forwarded,
        type: "button",
        isDisabled:
          state.disabled || element.props.isDisabled || forwarded.isDisabled,
        "aria-label": t(state.visible ? "hidePassword" : "showPassword"),
        onPress: (event) => {
          state.setVisible(!state.visible);
          (forwarded.onPress ?? element.props.onPress)?.(event);
        },
      })}
    </PasswordGlyphContext.Provider>
  );
}
