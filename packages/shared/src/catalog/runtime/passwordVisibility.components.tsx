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

export const PASSWORD_VISIBILITY_SLOT = "passwordVisibility";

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
  return cloneElement(element, {
    ...forwarded,
    type: "button",
    isDisabled:
      state.disabled || element.props.isDisabled || forwarded.isDisabled,
    "aria-label": t(state.visible ? "hidePassword" : "showPassword"),
    onPress: (event) => {
      state.setVisible(!state.visible);
      (forwarded.onPress ?? element.props.onPress)?.(event);
    },
  });
}
