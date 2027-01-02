// ADR-353 Phase 2 — delegated DOM bindings of the `textfield` family (textfield · otpinput · textarea · numberfield · searchfield · field · form).
// Moved out of `delegatedDom.runtime.ts` unchanged: a document installs only the families its types use
// (`domFamilies.ts`), Builder · Preview install all of them (`domFullInstall.ts`).
import { PasswordTextField } from "../passwordVisibility.components";
import { OtpTextField } from "../otpInput.components";
import { catalogOtpCode } from "../../document/otpInput";
import { createElement, type ElementType } from "react";
import { NumberField as AriaNumberField } from "react-aria-components/NumberField";
import { SearchField as AriaSearchField } from "react-aria-components/SearchField";
import { TextField as AriaTextField } from "react-aria-components/TextField";
import { DataField } from "../../../components/Field";
import { Form } from "../../../components/Form";
import { catalogNumberFormatOptions } from "../../document/numberFormatValue";
import { type CatalogConsumerNode } from "../compositionRoot";
import { catalogNumberFieldValue } from "../presence";
import { bool, marker, renderAll, str } from "../delegatedDom.base";
import {
  hiddenRacProps,
  num,
  opt,
  type DelegatedDomBinding,
} from "../delegatedDom.runtime";
import { nodeTreeField } from "./delegated.shared.withI18n";
import { markerWrap } from "./delegated.shared.markerWrap";
import type { Forwarded } from "../forwarded";

const inputHints = (props: CatalogConsumerNode["props"]) => ({
  autoComplete: opt(props.autoComplete),
  autoCorrect: opt(props.autoCorrect),
  inputMode: opt(props.inputMode),
  enterKeyHint: opt(props.enterKeyHint),
  spellCheck: opt(props.spellCheck),
});

const textFieldInputProps = (props: CatalogConsumerNode["props"]) =>
  // (Unchecked: `inputMode` · `enterKeyHint` are text the document wrote.)
  ({
    ...inputHints(props),
    defaultValue: str(props.value),
    maxLength: num(props.maxLength),
    minLength: num(props.minLength),
    pattern: opt(props.pattern),
  }) satisfies Forwarded<"TextField", "inputMode" | "enterKeyHint">;

const plainTextField = nodeTreeField(
  AriaTextField,
  "TextField",
  textFieldInputProps,
);

const passwordTextField = nodeTreeField(
  PasswordTextField,
  "TextField",
  textFieldInputProps,
);

export const DELEGATED_TEXTFIELD: Record<string, DelegatedDomBinding> = {
  textfield: {
    ...plainTextField,
    render: (input) =>
      (input.node.props.type === "password"
        ? passwordTextField
        : plainTextField
      ).render(input),
  },
  otpinput: nodeTreeField(OtpTextField, "OtpInput", (props, input) => ({
    ...inputHints(props),
    defaultValue: catalogOtpCode(props.value, props),
    initialCode: catalogOtpCode(
      input?.root.domInputs.get(input.node.id)?.props.value,
      props,
    ),
    maxLength: num(props.maxLength),
    pattern: opt(props.pattern),
    customPattern: opt(props.customPattern),
    textAlign: opt(props.textAlign),
    form: opt(props.form),
  })),
  textarea: nodeTreeField(
    AriaTextField,
    "TextField",
    (props) =>
      ({
        ...inputHints(props),
        defaultValue: str(props.value),
        maxLength: num(props.maxLength),
        minLength: num(props.minLength),
        // (Unchecked: `inputMode` · `enterKeyHint` are text the document wrote.)
      }) satisfies Forwarded<"TextField", "inputMode" | "enterKeyHint">,
  ),
  // S2: no value is an empty input (RAC `NaN`) that shows the placeholder — not 0.
  numberfield: nodeTreeField(
    AriaNumberField,
    "NumberField",
    (props) =>
      ({
        defaultValue: catalogNumberFieldValue(props.value),
        minValue: num(props.minValue),
        maxValue: num(props.maxValue),
        step: num(props.step),
        formatOptions: catalogNumberFormatOptions(props.formatOptions),
        isWheelDisabled: bool(props.isWheelDisabled),
      }) satisfies Forwarded<"NumberField">,
    (props) => [props.locale],
  ),
  searchfield: nodeTreeField(
    AriaSearchField,
    "SearchField",
    (props) =>
      ({
        ...inputHints(props),
        // S2 `type` — RAC's SearchField gives it to its input (unset = `search`).
        type: opt(props.type),
        defaultValue: str(props.value),
        maxLength: num(props.maxLength),
        minLength: num(props.minLength),
        pattern: opt(props.pattern),
        // (Its name with no visible label — an Autocomplete's search, S2 `aria-label`; RAC gives it to
        //  its input.)
        "aria-label": opt(props["aria-label"]),
        // (Unchecked: `inputMode` · `enterKeyHint` are text the document wrote.)
      }) satisfies Forwarded<"SearchField", "inputMode" | "enterKeyHint">,
  ),
  field: {
    render: (input) => {
      const props = input.node.props;
      return markerWrap(
        input,
        createElement(
          DataField as ElementType,
          {
            key: input.node.id,
            style: input.style,
            fieldKey: props.key,
            label: props.label,
            type: props.type,
            value: props.value,
            showLabel: props.showLabel !== false,
            visible: props.visible !== false,
          },
          ...renderAll(input),
        ),
      );
    },
  },
  form: {
    render: (input) => {
      const props = input.node.props;
      return createElement(
        Form as ElementType,
        {
          ...marker(input),
          ...hiddenRacProps(input),
          style: input.style,
          action: opt(props.action),
          method: props.method || undefined,
          // ADR-280 Decision 9 — a Form without an authored destination (no `action`, not
          // `method="dialog"`) does not leave the page on submit (it would reload the Preview ·
          // the published page); an authored `action` · `dialog` keeps HTML's own submission.
          onSubmit: (event: { preventDefault(): void }) => {
            if (!str(props.action).trim() && props.method !== "dialog")
              event.preventDefault();
          },
          encType: props.encType || undefined,
          target: props.target || undefined,
          validationBehavior: props.validationBehavior || undefined,
          // S2 `validationErrors` (S2 체크리스트 부록 D.3 2단계): a submit's field errors (the runtime
          // value `callEndpoint` writes from the endpoint's `errorsPath`) — RAC shows each on the field
          // of that `name` until the user changes it.
          validationErrors:
            props.validationErrors && typeof props.validationErrors === "object"
              ? props.validationErrors
              : undefined,
          labelPosition: props.labelPosition || undefined,
          labelAlign: props.labelAlign || undefined,
          necessityIndicator: props.necessityIndicator || undefined,
          size: str(props.size) || "M",
        },
        ...renderAll(input),
      );
    },
  },
};
