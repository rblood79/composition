// ADR-353 Phase 2 — delegated DOM bindings of the `listbox` family (selectboxgroup · selectbox · listbox).
// Moved out of `delegatedDom.runtime.ts` unchanged: a document installs only the families its types use
// (`domFamilies.ts`), Builder · Preview install all of them (`domFullInstall.ts`).
import { catalogSelectBoxText } from "../selectBoxText";
import { selectBoxDisabledKeys } from "../selectBoxSelection";
import { createElement, type ElementType } from "react";
import {
  ListBox as AriaListBox,
  ListBoxItem as AriaSelectBoxItem,
  ListBoxLoadMoreItem,
} from "react-aria-components/ListBox";
import { ListBox } from "../../../components/ListBox";
import { resolveStaticItemKey } from "../../slotRoles";
import { catalogSelectionValue, SELECTED_KEYS } from "../runtimeStateProps";
import { RAC_COLLECTION_CHILD_TYPES } from "../../nesting/nestingRules";
import { racSlotProps } from "../racSlot";
import { RacSlotScope } from "../racSlotScope";
import { catalogStateChildren } from "../stateFrames";
import { CalendarPickerList } from "../delegatedDom.components";
import { catalogValueTemplateOf } from "../valueBindings";
import {
  bool,
  catalogEmptyState,
  catalogTypeName,
  children,
  marker,
  renderAll,
  str,
} from "../delegatedDom.base";
import {
  catalogListPicker,
  catalogLoadMoreItem,
  catalogRenderRuns,
  controlled,
  disabledKeysProp,
  isCalendarPicker,
  isEmptyStateChild,
  runtimeState,
  selectionKey,
  stateKey,
  type DelegatedDomBinding,
} from "../delegatedDom.runtime";
import type { Forwarded } from "../forwarded";

/** A ListBox's · Menu's RAC collection children (the traits table's `children` column). */
const LISTBOX_CHILD_TYPES: ReadonlySet<string> = new Set(
  RAC_COLLECTION_CHILD_TYPES.ListBox,
);

export const DELEGATED_LISTBOX: Record<string, DelegatedDomBinding> = {
  selectboxgroup: {
    render: (input) => {
      const props = input.node.props;
      const items = children(input).filter(
        (child) => catalogTypeName(input.root, child) === "SelectBox",
      );
      const selected = runtimeState(input, "selectedKeys") as string[] | "all";
      return createElement(RacSlotScope, {
        context: "ListBox",
        authored: props.slot,
        render: (resolution) =>
          createElement(
            AriaListBox as ElementType,
            {
              ...marker(input),
              ...racSlotProps(resolution),
              key: stateKey(input, selectionKey(input.node.id, selected)),
              className: "react-aria-SelectBoxGroup",
              "data-size": "M",
              "data-selection-mode": props.selectionMode || "single",
              style: input.style,
              "aria-label":
                props["aria-label"] ||
                (props["aria-labelledby"] ? undefined : "Options"),
              "aria-labelledby": props["aria-labelledby"],
              "aria-describedby": props["aria-describedby"],
              "aria-details": props["aria-details"],
              autoFocus: props.autoFocus,
              escapeKeyBehavior: props.escapeKeyBehavior,
              layout: "grid",
              // (S2 passes the group's orientation to the ListBox — grid keyboard navigation and the
              //  `data-orientation` its column blocks key on.)
              orientation: props.orientation || "vertical",
              selectionMode: props.selectionMode || "single",
              disallowEmptySelection: bool(props.disallowEmptySelection),
              disabledKeys: selectBoxDisabledKeys(
                props,
                items.map((child) => ({
                  key: resolveStaticItemKey(
                    child.props as Record<string, unknown>,
                    child.id,
                  ),
                  isDisabled: child.props.isDisabled === true,
                })),
              ),
              ...controlled(
                input,
                SELECTED_KEYS,
                selected,
                catalogSelectionValue,
              ),
              // (Unchecked: the document's value reaches RAC as it is.)
            } satisfies Forwarded<
              "ListBox",
              | "aria-label"
              | "aria-labelledby"
              | "aria-describedby"
              | "aria-details"
              | "autoFocus"
              | "escapeKeyBehavior"
              | "orientation"
              | "selectionMode"
            >,
            ...renderAll(input, items),
          ),
      });
    },
  },
  selectbox: {
    render: (input) =>
      createElement(AriaSelectBoxItem as ElementType, {
        ...marker(input),
        id: resolveStaticItemKey(
          input.node.props as Record<string, unknown>,
          input.node.id,
        ),
        className: "react-aria-SelectBox",
        "data-variant": "default",
        "data-size": "M",
        "data-orientation": input.node.derivedProps?.orientation || "vertical",
        style: input.style,
        textValue: catalogSelectBoxText(input.node, (id) =>
          input.root.domInputs.get(id),
        ),
        "aria-label": input.node.props["aria-label"],
        isDisabled: input.node.props.isDisabled,
        children: catalogStateChildren(input.node.id, () => renderAll(input)),
        // (Unchecked: `slot` is `marker`'s DOM slot; the others are the document's value reaches RAC as it is.)
      } satisfies Forwarded<
        "ListBoxItem",
        "slot" | "aria-label" | "isDisabled"
      >),
  },
  listbox: {
    ownsChild: (child, _parent, root) =>
      !LISTBOX_CHILD_TYPES.has(catalogTypeName(root, child)) &&
      !isEmptyStateChild(child, root),
    render: (input) => {
      const props = input.node.props;
      // A picker's list (ADR-253 Phase 4): RAC's Select · ComboBox own its name, selection and
      // focus (their context), and its sheet reads the picker's size.
      const picker = catalogListPicker(input.root, input.node);
      const inPicker = !!picker;
      // ADR-256 Phase 9: a calendar month · year picker's list — RAC makes the items (the
      // picker's render props); the ListBoxItem node is the template drawn once per item.
      if (picker && isCalendarPicker(input, picker)) {
        const item = children(input).find(
          (child) => catalogTypeName(input.root, child) === "ListBoxItem",
        );
        return createElement(CalendarPickerList, {
          key: input.node.id,
          listProps: {
            "data-catalog-id": input.node.id,
            style: input.style,
            className: "react-aria-ListBox",
            "data-size": str(picker.props.size || "M"),
          },
          itemId: item?.id,
          // (The item's own text — the reference's `{item.formatted}` — or its child nodes.)
          itemText: item
            ? String(
                catalogValueTemplateOf(item)?.props?.children ??
                  item.props.children ??
                  "",
              )
            : "{formatted}",
          renderItemChildren: () =>
            (item?.children ?? []).map((id) => input.renderChild(id)),
        });
      }
      // (RAC's ListBox itself, as the reference's pickers compose it: the shared ListBox's
      // variant marks are the standalone list's.)
      const selected = inPicker
        ? []
        : (runtimeState(input, "selectedKeys") as string[] | "all");
      return createElement(
        (inPicker ? AriaListBox : ListBox) as ElementType,
        inPicker
          ? {
              ...marker(input),
              style: input.style,
              className: "react-aria-ListBox",
              "data-size": str(picker!.props.size || "M"),
              ...catalogEmptyState(input),
            }
          : {
              ...marker(input),
              key: stateKey(input, selectionKey(marker(input).key, selected)),
              style: input.style,
              "aria-label": str(props.label || "List"),
              // (No variant axis — S2 · RAC · v3 have none, 2026-10-12. The shared ListBox's own
              // default "primary" would turn on its old `[data-variant=primary]` sheet.)
              variant: "default",
              orientation: props.orientation || "vertical",
              selectionMode: props.selectionMode ?? "none",
              disallowEmptySelection: bool(props.disallowEmptySelection),
              ...disabledKeysProp(props),
              autoFocus: bool(props.autoFocus),
              // (Its items set Selected — the item's edit surface, 2026-10-13; in a running
              // Preview the selection is controlled — ADR-280.)
              ...controlled(
                input,
                SELECTED_KEYS,
                selected,
                catalogSelectionValue,
              ),
              ...catalogEmptyState(input),
            },
        ...catalogRenderRuns(
          input,
          children(input).filter((child) =>
            LISTBOX_CHILD_TYPES.has(catalogTypeName(input.root, child)),
          ),
          ListBoxLoadMoreItem,
          "menu",
        ),
        ...catalogLoadMoreItem(
          input.root,
          input.node,
          input.loadMore,
          ListBoxLoadMoreItem,
          "menu",
          (id) => input.pages?.(id) ?? false,
          (id, ownerId) => input.moreLoaded?.(id, ownerId) ?? false,
        ),
      );
    },
  },
};
