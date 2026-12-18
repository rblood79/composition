import { OTP_CODE_LENGTH } from "../document/otpInput";
import type { PrimitiveBinding } from "../types";
import { VALIDATE_PROP } from "./validateProp";

export const otpInputBinding: PrimitiveBinding = {
  source: {
    kind: "internal",
    renderer: "otpinput",
  },
  props: {
    accepts: {
      label: { kind: "string", label: "Label", section: "content" },
      description: { kind: "string", label: "Description", section: "content" },
      errorMessage: {
        kind: "string",
        label: "Error message",
        section: "validation",
      },
      name: { kind: "string", label: "Name", section: "forms" },
      value: { kind: "string", label: "Value", section: "value" },
      maxLength: {
        kind: "number",
        label: "Max length",
        section: "validation",
        // (No `max` here: a bounded number is a slider, and every other `maxLength` is a stepper —
        //  the 1..OTP_MAX_CODE_LENGTH clamp is `otpInput.ts`'s, which the field reads.)
        min: 1,
        default: OTP_CODE_LENGTH,
      },
      pattern: {
        kind: "enum",
        label: "Code pattern",
        section: "validation",
        default: "digits",
        options: [
          { value: "digits", label: "Digits" },
          { value: "letters", label: "Letters" },
          { value: "alphanumeric", label: "Alphanumeric" },
          { value: "custom", label: "Custom" },
        ],
      },
      customPattern: {
        kind: "string",
        label: "Allowed characters (e.g. [A-F0-9])",
        section: "value",
        visibleWhen: { key: "pattern", equals: "custom" },
      },
      inputMode: {
        kind: "enum",
        label: "Input mode",
        section: "forms",
        options: [
          { value: "decimal", label: "Decimal" },
          { value: "none", label: "None" },
          { value: "numeric", label: "Numeric" },
          { value: "tel", label: "Telephone" },
          { value: "text", label: "Text" },
        ],
      },
      autoComplete: {
        kind: "string",
        label: "Auto complete",
        section: "forms",
        default: "one-time-code",
      },
      form: { kind: "string", label: "Form ID", section: "forms" },
      textAlign: {
        kind: "enum",
        label: "Input text alignment",
        section: "appearance",
        options: [
          { value: "start", label: "Start" },
          { value: "center", label: "Center" },
          { value: "end", label: "End" },
        ],
      },
      autoFocus: { kind: "boolean", label: "Auto Focus", section: "state" },
      isRequired: { kind: "boolean", label: "Required", section: "validation" },
      isDisabled: { kind: "boolean", label: "Disabled", section: "state" },
      isReadOnly: { kind: "boolean", label: "Read only", section: "state" },
      isInvalid: { kind: "boolean", label: "Invalid", section: "validation" },
      validate: VALIDATE_PROP,
    },
    toRacProps: "default",
  },
};
