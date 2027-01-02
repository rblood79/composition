// ADR-353 Phase 2 — delegated DOM bindings of the `toggle` family (switch · radio · radiobutton · switchbutton · checkbox · checkboxbutton · checkboxgroup · checkboxitems · radioitems · radiogroup · togglebutton · segmentedcontrol · segmentedcontrolitem · togglebuttongroup).
// Moved out of `delegatedDom.runtime.ts` unchanged: a document installs only the families its types use
// (`domFamilies.ts`), Builder · Preview install all of them (`domFullInstall.ts`).
import { catalogEffectiveStaticColor } from "../staticBackdrop";
import {
  SegmentedControlItem as AriaSegmentButton,
  SegmentedControl as AriaSegmentGroup,
} from "../../../components/SegmentedControl";
import { catalogSegmentItems } from "../segmentedSelection";
import { catalogPickerSelectionItem } from "../pickerSelection";
import { CatalogPickerSelectionSlot } from "../pickerSelection.components";
import { createElement, type ElementType, Fragment } from "react";
import {
  CheckboxButton as AriaCheckboxButton,
  CheckboxField as AriaCheckboxField,
} from "react-aria-components/Checkbox";
import { CheckboxGroup as AriaCheckboxGroup } from "react-aria-components/CheckboxGroup";
import {
  RadioButton as AriaRadioButton,
  RadioField as AriaRadioField,
  RadioGroup as AriaRadioGroup,
} from "react-aria-components/RadioGroup";
import {
  SwitchButton as AriaSwitchButton,
  SwitchField as AriaSwitchField,
} from "react-aria-components/Switch";
import { CheckboxIndicatorBox } from "../../../components/Checkbox";
import { ToggleButton } from "../../../components/ToggleButton";
import { ToggleButtonGroup } from "../../../components/ToggleButtonGroup";
import { catalogItemKey } from "../groupSelection";
import {
  type CatalogCompositionRoot,
  type CatalogConsumerNode,
} from "../compositionRoot";
import {
  catalogSelectionValue,
  IS_SELECTED,
  SELECTED_KEY,
  SELECTED_KEYS,
  VALUE,
} from "../runtimeStateProps";
import {
  catalogSelectionCheckboxHidden,
  catalogToggleGroupItems,
  catalogToggleGroupOf,
} from "../presence";
import { catalogAuthoredVisual } from "../libraryVisual";
import { racSlotProps } from "../racSlot";
import { RacSlotScope } from "../racSlotScope";
import {
  catalogStateChildren,
  catalogStateFrame,
  catalogValueGate,
} from "../stateFrames";
import { GroupToggleFrame, SelfToggleButton } from "../delegatedDom.components";
import {
  type CatalogFieldControl,
  bool,
  catalogDomPartParent,
  catalogTypeName,
  type DelegatedDomInput,
  domGet,
  groupTypeOf,
  marker,
  renderAll,
  str,
  ToggleIndicatorContext,
  type ToggleIndicators,
  type ToggleRenderProps,
} from "../delegatedDom.base";
import {
  authoredInvalid,
  catalogDomFieldValidate,
  catalogDomValidationWatched,
  controlled,
  opt,
  runtimeState,
  stateKey,
  type DelegatedDomBinding,
} from "../delegatedDom.runtime";
import type { Forwarded } from "../forwarded";

/**
 * RAC 1.22 splits a toggle into `CheckboxField` · `SwitchField` (the toggle's props) and its
 * `*Button` (the `label`) — hover is the button's (`CheckboxButtonProps extends HoverEvents`;
 * `CheckboxFieldProps` has none — installed `Checkbox.mjs` `useHover({...props})` in the button).
 * A rule on the Checkbox · Switch node (the Field) reaches the button here.
 */
function toggleHoverHandlers(
  input: DelegatedDomInput,
): Record<string, (...args: unknown[]) => void> {
  const owner = input.root.domInputs.get(input.node.parentId);
  if (!owner || !TOGGLE_FIELD_TYPES.has(catalogTypeName(input.root, owner)))
    return {};
  return Object.fromEntries(
    Object.entries(input.handlersOf?.(owner.id) ?? {}).filter(([name]) =>
      name.startsWith("onHover"),
    ),
  );
}

const TOGGLE_FIELD_TYPES: ReadonlySet<string> = new Set(["Checkbox", "Switch"]);

function toggleButton(
  component: ElementType,
  className: string,
  indicators: ToggleIndicators,
): DelegatedDomBinding {
  return {
    // (The toggle's hover rules are drawn here — a rule added on the toggle renders it again.)
    watchesChildren: (node) => [node.parentId],
    render: (input) => {
      const content = (state: ToggleRenderProps) =>
        catalogStateFrame(
          input.node.id,
          input.node.id,
          state,
          createElement(
            ToggleIndicatorContext.Provider,
            { value: { state, indicators } },
            ...input.node.children.map((id) => {
              const child = input.root.domInputs.get(id);
              const indicator = child
                ? indicators[catalogTypeName(input.root, child)]
                : undefined;
              return indicator ? indicator(id, state) : input.renderChild(id);
            }),
          ),
        );
      const parent = input.root.domInputs.get(input.node.parentId);
      if (
        parent &&
        catalogPickerSelectionItem(
          parent,
          domGet(input.root),
          input.root.typeOf,
        )
      )
        return catalogValueGate(
          input.node.id,
          { isSelected: parent.id, isDisabled: parent.id },
          (read) => {
            const state = {
              isSelected: read("isSelected").value === true,
              isIndeterminate: false,
            };
            return createElement(
              "span",
              {
                ...marker(input),
                style: input.style,
                className,
                "data-selected": state.isSelected || undefined,
                "data-disabled": read("isDisabled").value === true || undefined,
              },
              content(state),
            );
          },
        );
      const owner = catalogDomPartParent(input.root, input.node);
      // (The sheet colors the button itself, which would cut the color the author gave the toggle.)
      const color = owner
        ? catalogAuthoredVisual(input.root, owner).color
        : undefined;
      return createElement(component, {
        ...marker(input),
        "data-emphasized": owner?.props.isEmphasized === true || undefined,
        ...toggleHoverHandlers(input),
        style:
          typeof color === "string" ? { color, ...input.style } : input.style,
        className,
        children: content,
      });
    },
  };
}

/** A group's items and the containers between — a change to either can move its value. */
const groupWatched = (
  group: CatalogConsumerNode,
  root: CatalogCompositionRoot,
  itemType: string,
) => {
  const { items, containers } = catalogToggleGroupItems(
    group,
    itemType,
    domGet(root),
    (record) => catalogTypeName(root, record),
  );
  return [...containers, ...items].map((record) => record.id);
};

/** A grouped Checkbox's RAC value: its own `value`, else its record id (RAC needs a key). */
const groupItemValue = (box: CatalogConsumerNode): string =>
  str(box.props.value) || box.id;

/** The group a toggle's DOM input belongs to (`catalogToggleGroupOf` over the DOM inputs). */
const domToggleGroupOf = (
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
) =>
  catalogToggleGroupOf(node, domGet(root), (record) =>
    catalogTypeName(root, record),
  );

/** A Checkbox · Switch an editor drives (`fieldOf`): its value · change · read-only · disabled. */
const toggleFieldProps = (
  props: Readonly<Record<string, unknown>>,
  field: Pick<
    CatalogFieldControl,
    "value" | "onChange" | "isReadOnly" | "isDisabled"
  >,
) => ({
  defaultSelected: undefined,
  isSelected: !!field.value,
  onChange: field.onChange,
  isReadOnly: !!(props.isReadOnly || field.isReadOnly),
  isDisabled: !!(props.isDisabled || field.isDisabled),
});

// ── bindings ───────────────────────────────────────────────────────────
/** A ToggleButtonGroup's ToggleButtons (any depth — RAC context) and the containers between. */
function groupToggleButtons(
  group: CatalogConsumerNode,
  root: CatalogCompositionRoot,
): { buttons: CatalogConsumerNode[]; frames: CatalogConsumerNode[] } {
  const { items, containers } = catalogToggleGroupItems(
    group,
    "ToggleButton",
    domGet(root),
    (record) => catalogTypeName(root, record),
  );
  return { buttons: items, frames: containers };
}

export const DELEGATED_TOGGLE: Record<string, DelegatedDomBinding> = {
  // ADR-256 Phase 3: the Switch is RAC `SwitchField` — its children in order (the SwitchButton, a
  // Description, a FieldError, anything the author put in).
  switch: {
    watchesChildren: (node, root) => catalogDomValidationWatched(node, root),
    render: (input) => {
      const props = input.node.props;
      // (A schedule editor's all-day Switch — ADR-336 사용자 결정 5: its value is the editor's
      //  draft, as a Checkbox field's is.)
      const field = input.fieldOf?.(input.node);
      return createElement(AriaSwitchField as ElementType, {
        ...marker(input),
        key: stateKey(input, `${input.node.id}:${bool(props.isSelected)}`),
        style: input.style,
        className: "react-aria-Switch",
        "data-size": str(props.size) || "M",
        // (S2 `isEmphasized` — the rule's emphasized variant, which the Canvas paints.)
        "data-emphasized": bool(props.isEmphasized) || undefined,
        ...controlled(
          input,
          IS_SELECTED,
          bool(runtimeState(input, "isSelected")),
        ),
        isDisabled: bool(props.isDisabled),
        isReadOnly: bool(props.isReadOnly),
        isRequired: bool(props.isRequired),
        isInvalid: authoredInvalid(props),
        validate: catalogDomFieldValidate(input),
        name: opt(props.name),
        value: opt(props.value),
        autoFocus: bool(props.autoFocus),
        ...(field && toggleFieldProps(props, field)),
        // (Its render props are the state frame of the `showWhen` nodes inside — Decision 7.)
        children: catalogStateChildren(input.node.id, () => renderAll(input)),
      } satisfies Forwarded<"SwitchField">);
    },
  },
  // ADR-256 Phase 3: the Radio is RAC `RadioField` — its children in order (the RadioButton, a
  // Description, anything the author put in). Outside a RadioGroup it needs RAC's group state: a
  // host group with no box of its own (`display: contents` — the old `hostOrphanRadio`).
  radio: {
    render: (input) => {
      const props = input.node.props;
      const element = createElement(AriaRadioField as ElementType, {
        ...marker(input),
        style: input.style,
        className: "react-aria-Radio",
        "data-size": str(props.size) || "M",
        "data-variant": str(props.variant) || "default",
        // (S2 context — the group's `isEmphasized`, which the resolver put on this record.)
        "data-emphasized": bool(props.isEmphasized) || undefined,
        value: str(props.value),
        isDisabled: bool(props.isDisabled),
        autoFocus: bool(props.autoFocus),
        // (Its render props are the state frame of the `showWhen` nodes inside — Decision 7.)
        children: catalogStateChildren(input.node.id, () => renderAll(input)),
      } satisfies Forwarded<"RadioField">);
      for (
        let parent = input.root.domInputs.get(input.node.parentId);
        parent;
        parent = input.root.domInputs.get(parent.parentId)
      )
        if (catalogTypeName(input.root, parent) === "RadioGroup")
          return element;
      return createElement(
        AriaRadioGroup,
        {
          key: `host:${input.node.id}`,
          "aria-label": "Radio sample",
          value: props.isSelected === true ? str(props.value) : null,
          style: { display: "contents" },
        } satisfies Forwarded<"RadioGroup">,
        element,
      );
    },
  },
  // ADR-256 Phase 3: the Radio's RAC `RadioButton` (the `label`) — its children in order; the
  // RadioIndicator node's place is the ring (`div.indicator` — `Radio.css`, the reference's).
  radiobutton: toggleButton(AriaRadioButton, "react-aria-RadioButton", {
    RadioIndicator: (key) =>
      createElement("div", { key, className: "indicator" }),
  }),
  // ADR-256 Phase 3: the Switch's RAC `SwitchButton` (the `label`) — its children in order; the
  // SwitchIndicator node's place is the track (`div.indicator` — `Switch.css`).
  switchbutton: toggleButton(AriaSwitchButton, "react-aria-SwitchButton", {
    SwitchIndicator: (key) =>
      createElement("div", { key, className: "indicator" }),
  }),
  // ADR-256 Phase 3: the Checkbox is RAC `CheckboxField` — its children in order (the CheckboxButton,
  // a Description, a FieldError, anything the author put in). In a CheckboxGroup it is one of the
  // group's values (its `value`, else its record id — the group's `defaultValue`). Phase 5f: its authored slot
  // connects it to the RAC context it renders in — a collection item's `selection` gives it the
  // item's selection (state · name · handler), so its own state props stay out (RAC merges the
  // element's props over the context's).
  checkbox: {
    render: (input) => {
      if (
        catalogSelectionCheckboxHidden(
          input.node,
          (id) => input.root.domInputs.get(id),
          input.root.typeOf,
        )
      )
        return createElement(Fragment, { key: input.node.id });
      const props = input.node.props;
      const pickerItem = catalogPickerSelectionItem(
        input.node,
        domGet(input.root),
        input.root.typeOf,
      );
      // ListBox 옵션은 선택을 소유한다. 실제 Checkbox 노드의 시각 자식만
      // 배치하고 중첩 input이나 독립적인 포커스 대상을 만들지 않는다.
      if (pickerItem)
        return createElement(CatalogPickerSelectionSlot, {
          children: catalogValueGate(
            input.node.id,
            { isSelected: pickerItem.id, isDisabled: pickerItem.id },
            (read) => {
              const state = {
                isSelected: read("isSelected").value === true,
                isDisabled: read("isDisabled").value === true,
                isIndeterminate: false,
              };
              return catalogStateFrame(
                input.node.id,
                input.node.id,
                state,
                createElement(
                  "span",
                  {
                    ...marker(input),
                    slot: "selection",
                    "aria-hidden": true,
                    className: "react-aria-Checkbox",
                    "data-size": str(props.size) || "M",
                    "data-selected": state.isSelected || undefined,
                    "data-disabled": state.isDisabled || undefined,
                    style: { ...input.style, pointerEvents: "none" },
                  },
                  ...renderAll(input),
                ),
              );
            },
          ),
        });
      const inGroup = !!domToggleGroupOf(input.root, input.node);
      const field = !inGroup && input.fieldOf?.(input.node);
      return createElement(RacSlotScope, {
        // A static render: RAC holds the selection and an authored change of the default starts the
        // element over (2026-10-09). A running Preview: controlled — ADR-280.
        key: stateKey(input, `${input.node.id}:${bool(props.isSelected)}`),
        context: "Checkbox",
        authored: props.slot,
        render: (resolution) =>
          createElement(AriaCheckboxField as ElementType, {
            "data-catalog-id": input.node.id,
            ...racSlotProps(resolution),
            style: input.style,
            className: "react-aria-Checkbox",
            "data-size": str(props.size) || "M",
            // (S2 `isEmphasized` — the rule's emphasized variant, which the Canvas paints.)
            "data-emphasized": bool(props.isEmphasized) || undefined,
            ...(resolution.kind === "named"
              ? {}
              : {
                  ...(inGroup
                    ? // (RAC's grouped item: its value is its key and form value, `props.name ||
                      // group's` — S2 passes both.)
                      {
                        value: groupItemValue(input.node),
                        name: opt(props.name),
                      }
                    : {
                        ...controlled(
                          input,
                          IS_SELECTED,
                          bool(runtimeState(input, "isSelected")),
                        ),
                        name: opt(props.name),
                        value: opt(props.value),
                        // (A grouped item has none — the group validates, as RAC's does.)
                        validate: catalogDomFieldValidate(input),
                      }),
                  isIndeterminate: bool(props.isIndeterminate),
                  isDisabled: bool(props.isDisabled),
                }),
            isInvalid: bool(props.isInvalid),
            isReadOnly: bool(props.isReadOnly),
            // (In a group RAC reads the item's `isRequired ?? group's` — an unset item's is the
            // group's, so a `false` here would cut the group's Required off.)
            isRequired: inGroup
              ? bool(props.isRequired) || undefined
              : bool(props.isRequired),
            autoFocus: bool(props.autoFocus),
            ...(field && toggleFieldProps(props, field)),
            // (Its render props are the state frame of the `showWhen` nodes inside — Decision 7.)
            children: catalogStateChildren(input.node.id, () =>
              renderAll(input),
            ),
          } satisfies Forwarded<"CheckboxField">),
      });
    },
  },
  // ADR-256 Phase 3: the Checkbox's RAC `CheckboxButton` (the `label`) — its children in order; the
  // CheckboxIndicator node's place is the indicator box, drawn by RAC's state (a part its owner
  // draws: the node has no element of its own).
  checkboxbutton: toggleButton(
    AriaCheckboxButton,
    "react-aria-CheckboxButton",
    {
      CheckboxIndicator: (key, { isSelected, isIndeterminate }) =>
        createElement(CheckboxIndicatorBox, {
          key,
          isSelected,
          isIndeterminate: isIndeterminate === true,
        }),
    },
  ),

  // ADR-256 Phase 3: a CheckboxGroup is RAC `CheckboxGroup` — its children in order (the Label, the
  // items wrapper, a Description, a FieldError, anything the author put in). Its value is the
  // selected items' values (each item is a `CheckboxField` with its `value`, else its record id —
  // `checkbox`).
  checkboxgroup: {
    // (Its items — through any element between: Codex Round 20 H2 — give its RAC children; its value
    //  is its own, ADR-308.)
    watchesChildren: (node, root) => [
      ...groupWatched(node, root, "Checkbox"),
      ...catalogDomValidationWatched(node, root),
    ],
    render: (input) => {
      const props = input.node.props;
      // (A `value` that reads a variable (「검색 추가」 — ADR-284 Phase 6) is that variable's value:
      //  `null` until something writes it, RAC's empty group.)
      const value = runtimeState(input, "value");
      const selected = Array.isArray(value) ? value.map(String) : [];
      const size = str(props.size) || "M";
      return createElement(
        AriaCheckboxGroup as ElementType,
        {
          ...marker(input),
          key: stateKey(input, `${input.node.id}:${selected.join(",")}`),
          style: input.style,
          className: "react-aria-CheckboxGroup",
          "data-orientation": str(props.orientation) || "vertical",
          "data-checkbox-size": size,
          "data-size": size,
          "data-label-position": str(props.labelPosition) || "top",
          // (S2 start · end — start is the sheet's default, so only end is an attribute.)
          "data-label-align": props.labelAlign === "end" ? "end" : undefined,
          ...controlled(input, VALUE, selected),
          isDisabled: bool(props.isDisabled),
          isInvalid: authoredInvalid(props),
          validate: catalogDomFieldValidate(input),
          isReadOnly: bool(props.isReadOnly),
          isRequired: bool(props.isRequired),
          name: opt(props.name),
        } satisfies Forwarded<"CheckboxGroup">,
        ...renderAll(input),
      );
    },
  },
  // ADR-251 · ADR-256 Phase 3: a group's items wrapper is the reference's `div.checkbox-items` /
  // `div.radio-items` (outside RAC's structure, no role) — its children in order, with its node's
  // marker. Its box is the group rule's (`orientation` block); what the author writes on it (the
  // Styles panel edits it — padding · gap) goes inline over that, as the Canvas lays it (2026-11-13
  // 전수 감사: the DOM dropped it while the Canvas drew it).
  checkboxitems: {
    render: (input) =>
      createElement(
        "div",
        { ...marker(input), className: "checkbox-items", style: input.style },
        ...renderAll(input),
      ),
  },
  radioitems: {
    render: (input) =>
      createElement(
        "div",
        { ...marker(input), className: "radio-items", style: input.style },
        ...renderAll(input),
      ),
  },
  // ADR-256 Phase 3: a RadioGroup is RAC `RadioGroup` — its children in order. Its value is the
  // first selected item's (each item is a `RadioField` with its `value` — `radio`), else its own.
  radiogroup: {
    watchesChildren: (node, root) => [
      ...groupWatched(node, root, "Radio"),
      ...catalogDomValidationWatched(node, root),
    ],
    render: (input) => {
      const props = input.node.props;
      const value = str(runtimeState(input, "value"));
      const size = str(props.size) || "M";
      return createElement(
        AriaRadioGroup as ElementType,
        {
          ...marker(input),
          key: stateKey(input, `${input.node.id}:${value}`),
          style: input.style,
          className: "react-aria-RadioGroup",
          "data-radio-size": size,
          "data-size": size,
          "data-label-position": str(props.labelPosition) || "top",
          // (S2 start · end — start is the sheet's default, so only end is an attribute.)
          "data-label-align": props.labelAlign === "end" ? "end" : undefined,
          // (No value is `null` — RAC reads `""` as a chosen value and takes every Radio out of
          // the Tab order; ADR-256 후속 7.)
          ...controlled(input, VALUE, value || null),
          orientation: str(props.orientation) || "vertical",
          isDisabled: bool(props.isDisabled),
          isInvalid: authoredInvalid(props),
          validate: catalogDomFieldValidate(input),
          isReadOnly: bool(props.isReadOnly),
          isRequired: bool(props.isRequired),
          name: opt(props.name),
          // (Unchecked: the document's value reaches RAC as it is.)
        } satisfies Forwarded<"RadioGroup", "orientation">,
        ...renderAll(input),
      );
    },
  },
  togglebutton: {
    render: (input) => {
      const props = input.node.props;
      // (An element between keeps it in the group's RAC context.)
      const inGroup = !!domToggleGroupOf(input.root, input.node);
      // Outside a group its selection is its own (RAC state): tracked so the `showWhen` nodes inside
      // read it (ADR-256 Decision 7 — the shared ToggleButton draws children, not RAC's function).
      if (!inGroup)
        return createElement(SelfToggleButton, {
          key: stateKey(input, `${input.node.id}:${bool(props.isSelected)}`),
          ownerId: input.node.id,
          defaultSelected: bool(props.isSelected),
          // (A running Preview: controlled by the record's runtime value — ADR-280.)
          ...(input.setRuntimeProps
            ? {
                selected: bool(runtimeState(input, "isSelected")),
                onSelectedChange: (next: boolean) =>
                  input.setRuntimeProps!(input.node.id, { isSelected: next }),
              }
            : {}),
          isDisabled: bool(props.isDisabled),
          render: (selection: Record<string, unknown>) =>
            createElement(
              ToggleButton as ElementType,
              {
                ...marker(input),
                id: input.node.id,
                style: input.style,
                ...selection,
                isDisabled: bool(props.isDisabled),
                autoFocus: bool(props.autoFocus),
                isEmphasized: bool(props.isEmphasized),
                isQuiet: bool(props.isQuiet),
                staticColor: catalogEffectiveStaticColor(input.node),
                size: props.size || "M",
              },
              typeof props.children === "string" ? props.children : null,
              ...renderAll(input),
            ),
        });
      // (ADR-308 R9 — its RAC key is its `id` (`catalogItemKey`), the key the group's selection
      // names; the state frame keeps the record as its identifier.)
      const itemKey = catalogItemKey(input.node, groupTypeOf(input.root));
      return createElement(GroupToggleFrame, {
        ownerId: input.node.id,
        itemKey,
        isDisabled: bool(props.isDisabled),
        children: createElement(
          ToggleButton as ElementType,
          {
            ...marker(input),
            id: itemKey,
            style: input.style,
            isDisabled: bool(props.isDisabled),
            autoFocus: bool(props.autoFocus),
            isEmphasized: bool(props.isEmphasized),
            isQuiet: bool(props.isQuiet),
            staticColor: catalogEffectiveStaticColor(input.node),
            size: props.size || "M",
          },
          typeof props.children === "string" ? props.children : null,
          ...renderAll(input),
        ),
      });
    },
  },
  // ADR-256 Phase 3: a ToggleButtonGroup draws its children in order (its ToggleButtons and anything
  // the author put in) — the shared group gives its buttons the S2 contexts (indicator · emphasized ·
  // quiet · static color).
  segmentedcontrol: {
    watchesChildren: (node, root) =>
      catalogSegmentItems(node, domGet(root)).map((item) => item.id),
    render: (input) => {
      const props = input.node.props;
      const selected = runtimeState(input, "selectedKey");
      return createElement(RacSlotScope, {
        context: "ToggleButtonGroup",
        authored: props.slot,
        render: (resolution) =>
          createElement(AriaSegmentGroup as ElementType, {
            ...marker(input),
            style: input.style,
            className: "react-aria-SegmentedControl",
            key: stateKey(input, `${input.node.id}:${selected}`),
            orientation:
              props.orientation === "vertical" ? "vertical" : "horizontal",
            "data-orientation": props.orientation || "horizontal",
            ...racSlotProps(resolution),
            "aria-labelledby": props["aria-labelledby"],
            "aria-describedby": props["aria-describedby"],
            "aria-details": props["aria-details"],
            selectionMode: "single",
            disallowEmptySelection: true,
            "aria-label": props["aria-label"],
            isDisabled:
              typeof props.isDisabled === "boolean"
                ? props.isDisabled
                : undefined,
            isJustified: bool(props.isJustified),
            ...controlled(input, SELECTED_KEY, selected),
            children: renderAll(input),
          }),
      });
    },
  },
  segmentedcontrolitem: {
    render: (input) =>
      createElement(RacSlotScope, {
        context: "ToggleButton",
        authored: input.node.props.slot,
        render: (resolution) =>
          createElement(AriaSegmentButton as ElementType, {
            ...marker(input),
            id: catalogItemKey(input.node, groupTypeOf(input.root)),
            style: input.style,
            className: "react-aria-SegmentedControlItem",
            ...racSlotProps(resolution),
            autoFocus: input.node.props.autoFocus,
            "aria-label": input.node.props["aria-label"],
            "aria-labelledby": input.node.props["aria-labelledby"],
            "aria-describedby": input.node.props["aria-describedby"],
            "aria-details": input.node.props["aria-details"],
            isDisabled:
              typeof input.node.props.isDisabled === "boolean"
                ? input.node.props.isDisabled
                : undefined,
            children: catalogStateChildren(input.node.id, () =>
              renderAll(input),
            ),
          }),
      }),
  },
  togglebuttongroup: {
    // Its ToggleButtons — through the frames the author put between (they stay in the group's RAC
    // context — ADR-256 후속 18); its selection is its own `selectedKeys` (ADR-308).
    watchesChildren: (node, root) => {
      const { buttons, frames } = groupToggleButtons(node, root);
      return [...frames, ...buttons].map((record) => record.id);
    },
    render: (input) => {
      const props = input.node.props;
      const selected = runtimeState(input, "selectedKeys") as string[] | "all";
      return createElement(
        ToggleButtonGroup as ElementType,
        {
          ...marker(input),
          key: stateKey(
            input,
            `${input.node.id}:${[...selected].sort().join(",")}`,
          ),
          style: input.style,
          orientation: props.orientation,
          selectionMode: props.selectionMode,
          disallowEmptySelection: bool(props.disallowEmptySelection),
          indicator: bool(props.indicator),
          isEmphasized: props.isEmphasized,
          isQuiet: props.isQuiet,
          // S2 isJustified (2026-10-10): the sheet's `[data-justified]` grows each button.
          isJustified: bool(props.isJustified),
          staticColor: catalogEffectiveStaticColor(input.node),
          size: props.size || "M",
          density: props.density || "regular",
          ...controlled(input, SELECTED_KEYS, selected, catalogSelectionValue),
          isDisabled: props.isDisabled,
        },
        ...renderAll(input),
      );
    },
  },
};
