// ADR-353 Phase 2 — delegated DOM bindings of the `picker` family (select · combobox).
// Moved out of `delegatedDom.runtime.ts` unchanged: a document installs only the families its types use
// (`domFamilies.ts`), Builder · Preview install all of them (`domFullInstall.ts`).
import { createElement } from "react";
import { CatalogComboBox } from "../comboBoxSelectionText";
import { Select as AriaSelect } from "react-aria-components/Select";
import {
  catalogSelectValue,
  INPUT_VALUE,
  SELECTED_KEY,
  VALUE,
} from "../runtimeStateProps";
import { CalendarPickerSelect } from "../delegatedDom.components";
import { bool, type DelegatedDomInput, str } from "../delegatedDom.base";
import {
  controlled,
  disabledKeysProp,
  isCalendarPicker,
  openState,
  opt,
  runtimeState,
  type DelegatedDomBinding,
} from "../delegatedDom.runtime";
import { nodeTreeField } from "./delegated.shared.withI18n";
import type { Forwarded } from "../forwarded";

function serverFiltered(
  input: DelegatedDomInput,
  props: Record<string, unknown>,
): Record<string, unknown> {
  const collectionId = input.serverFilterOf?.(input.node.id);
  const setFilterText = input.setFilterText;
  if (!collectionId || !setFilterText) return props;
  const onInputChange = props.onInputChange as
    ((value: string) => void) | undefined;
  return {
    ...props,
    onInputChange: (value: string) => {
      onInputChange?.(value);
      setFilterText(collectionId, value);
    },
    defaultFilter: () => true,
  };
}

/**
 * ADR-256 Phase 9 — a calendar picker's Select takes RAC's render props (the reference's
 * `<Select {...props}>`): its name, the focused month · year key and the move.
 */
function calendarPickerSelect(
  binding: DelegatedDomBinding,
): DelegatedDomBinding {
  return {
    ...binding,
    render: (input) => {
      const element = binding.render(input);
      return isCalendarPicker(input, input.node)
        ? createElement(CalendarPickerSelect, { key: input.node.id, element })
        : element;
    },
  };
}

export const DELEGATED_PICKER: Record<string, DelegatedDomBinding> = {
  // ADR-256 Phase 6c: the reference's tree — `Select > Label + Button(SelectValue + Icon) +
  // Text[description] + FieldError + Popover > ListBox`, each part in RAC's Select context (its
  // Popover takes the Select's trigger and place — `PopoverContext`). Without a visible label the
  // Select is named by its placeholder (RAC needs a label or an `aria-label`).
  select: calendarPickerSelect(
    nodeTreeField(
      AriaSelect,
      "Select",
      (props) =>
        ({
          placeholder: opt(props.placeholder),
          // Single (RAC's default) or Multiple — its ListBox and SelectValue follow RAC's state.
          selectionMode:
            props.selectionMode === "multiple" ? "multiple" : undefined,
          ...disabledKeysProp(props),
          "aria-label": str(props.label).trim()
            ? undefined
            : (opt(props.placeholder) ?? "Select an option"),
        }) satisfies Forwarded<"Select">,
      undefined,
      undefined,
      undefined,
      // (A calendar month · year picker's Select takes its value from the calendar — RAC's.)
      (input) =>
        isCalendarPicker(input, input.node)
          ? {}
          : input.node.props.catalogGanttScale === true && input.setRuntimeProps
            ? // (ADR-334 — a Gantt's scale Select: its value is the Gantt's `SelectContext`; its own
              //  controlled value would win over it.)
              openState(input)
            : {
                // (RAC 1.22 Select's selection is `value` · `onChange` — S2 Picker's; the deprecated
                // `selectedKey` is single only, RAC ignores it with `selectionMode: "multiple"`.)
                ...controlled(
                  input,
                  VALUE,
                  catalogSelectValue(
                    runtimeState(input, "value"),
                    input.node.props.selectionMode === "multiple",
                  ),
                ),
                ...openState(input),
              },
    ),
  ),
  // ADR-256 Phase 6d: the reference's tree — `ComboBox > Label + Group(Input + Button) +
  // Text[description] + FieldError + Popover > ListBox`, each part in RAC's ComboBox context (its
  // Popover takes the Group as trigger and its place — `PopoverContext`). Without a visible label
  // the ComboBox is named by its placeholder (RAC needs a label or an `aria-label`).
  combobox: nodeTreeField(
    CatalogComboBox,
    "ComboBox",
    (props) => ({
      isOpen: props.isOpen,
      defaultOpen: props.defaultOpen,
      allowsCustomValue: bool(props.allowsCustomValue),
      menuTrigger: opt(props.menuTrigger),
      // RAC `defaultFilter` as data (S2 체크리스트 부록 D.3 2단계) — `CatalogComboBox` makes the
      // function (`useFilter`); a server-filtered list's keeps every item (`serverFiltered`).
      filterMode:
        props.defaultFilter === "startsWith" ? "startsWith" : undefined,
      ...disabledKeysProp(props),
      "aria-label": str(props.label).trim()
        ? undefined
        : (opt(props.placeholder) ?? "Select an option"),
    }),
    undefined,
    undefined,
    undefined,
    // (A running Preview: its selection and input text controlled — ADR-280. A server-filtered
    // ComboBox — its endpoint reads `{{ filterText }}` — loads with the text, the reference's
    // `inputValue={list.filterText} onInputChange={list.setFilterText}`: the list does not filter
    // again. With both controlled, RAC leaves the input text to the selection's writer —
    // `CatalogComboBox`.)
    (input) =>
      input.setRuntimeProps
        ? {
            ...openState(input),
            onSelectionText: (patch: Record<string, unknown>) =>
              input.setRuntimeProps!(input.node.id, patch),
            ...controlled(
              input,
              SELECTED_KEY,
              runtimeState(input, "selectedKey") ?? null,
            ),
            ...serverFiltered(
              input,
              controlled(
                input,
                INPUT_VALUE,
                str(runtimeState(input, "inputValue")),
              ),
            ),
          }
        : controlled(
            input,
            SELECTED_KEY,
            runtimeState(input, "selectedKey") ?? null,
          ),
  ),
};
