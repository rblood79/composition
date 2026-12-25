// ADR-353 Phase 2 — delegated DOM bindings of the `shared.withI18n` family ().
// Moved out of `delegatedDom.runtime.ts` unchanged: a document installs only the families its types use
// (`domFamilies.ts`), Builder · Preview install all of them (`domFullInstall.ts`).
import { getPrimitiveBinding } from "../../bindings";
import { catalogS2RacProps } from "../../bindings/s2RacProps";
import { createElement, type ElementType, type ReactElement } from "react";
import { CatalogSharedColorField } from "../sharedPicker.components";
import { type CatalogConsumerNode } from "../compositionRoot";
import { VALUE } from "../runtimeStateProps";
import { ForwardingI18nProvider } from "../delegatedDom.components";
import { type DelegatedDomInput, renderAll, str } from "../delegatedDom.base";
import {
  catalogDomValidationWatched,
  controlled,
  fieldBase,
  inAutocomplete,
  sharedPickerColor,
  type DelegatedDomBinding,
} from "../delegatedDom.runtime";

export function withI18n(
  element: ReactElement,
  locale: unknown,
  calendar?: unknown,
): ReactElement {
  if (!locale && !calendar) return element;
  // (A calendar system alone extends the environment's locale — RAC's default.)
  const base = String(locale || globalThis.navigator?.language || "en-US");
  const tag = calendar ? `${base}-u-ca-${String(calendar)}` : base;
  // (ADR-280 Decision 5 — the provider forwards the rules' handlers to the field.)
  return createElement(ForwardingI18nProvider, {
    key: element.key,
    locale: tag,
    element,
  });
}

export function nodeTreeField(
  component: ElementType,
  type: string,
  own: (
    props: CatalogConsumerNode["props"],
    input?: DelegatedDomInput,
  ) => Record<string, unknown>,
  i18n?: (props: CatalogConsumerNode["props"]) => [unknown, unknown?],
  defaultLabelAlign?: string,
  /** ADR-280 — RAC's changed value as the record's runtime `value` (the document's form). */
  toOverride: (next: unknown) => unknown = (next) => next,
  /** ADR-280 — the field's other RAC states (a picker's selection · open state · input text). */
  states?: (input: DelegatedDomInput) => Record<string, unknown>,
): DelegatedDomBinding {
  return {
    // (S2 체크리스트 부록 D.3 — a rule reading another field of its Form judges again when it changes.)
    watchesChildren: (node, root) => catalogDomValidationWatched(node, root),
    render: (input) => {
      const props = input.node.props;
      const {
        necessityIndicator: _necessity,
        labelPosition,
        labelAlign,
        isQuiet,
        ...base
      } = fieldBase(input);
      const ownProps = own(props, input);
      const sharedColor = type === "ColorField" && sharedPickerColor(input);
      if (sharedColor) delete ownProps.defaultValue;
      const field = sharedColor ? undefined : input.fieldOf?.(input.node);
      const element = createElement(
        sharedColor ? CatalogSharedColorField : component,
        {
          ...base,
          className: `react-aria-${type}`,
          "data-size": str(props.size) || "M",
          "data-label-position": labelPosition,
          "data-label-align": labelAlign ?? defaultLabelAlign,
          "data-quiet": isQuiet ? "true" : undefined,
          ...ownProps,
          ...catalogS2RacProps(getPrimitiveBinding(type)?.props.accepts, props),
          // A static render: RAC's value is the run state — `defaultValue`; a document edit of the
          // value starts it again, as the Slider's does. A running Preview: controlled from the
          // first render (always a defined value — `null` for none) and the change goes to the
          // record's runtime `value` (ADR-280 Decision 4).
          ...("defaultValue" in ownProps
            ? input.setRuntimeProps && !inAutocomplete(input)
              ? {
                  defaultValue: undefined,
                  ...controlled(
                    input,
                    VALUE,
                    ownProps.defaultValue ?? null,
                    toOverride,
                  ),
                }
              : { key: `${input.node.id}:${String(ownProps.defaultValue)}` }
            : {}),
          ...states?.(input),
          ...(field && {
            key: input.node.id,
            defaultValue: undefined,
            ...(field.inputType && { type: field.inputType }),
            ...(field.granularity && { granularity: field.granularity }),
            ...(field.autoFocus !== undefined && {
              autoFocus: field.autoFocus,
            }),
            value: field.value,
            onChange: field.onChange,
            isReadOnly: !!(base.isReadOnly || field.isReadOnly),
            isDisabled: !!(base.isDisabled || field.isDisabled),
          }),
        },
        ...renderAll(input),
      );
      if (!i18n) return element;
      const [locale, calendar] = i18n(props);
      return withI18n(element, locale, calendar);
    },
  };
}
